from pathlib import Path

from aws_cdk import CfnOutput, Fn, RemovalPolicy, Stack
from aws_cdk import aws_autoscaling as autoscaling
from aws_cdk import aws_certificatemanager as acm
from aws_cdk import aws_cloudfront as cloudfront
from aws_cdk import aws_cloudfront_origins as origins
from aws_cdk import aws_ec2 as ec2
from aws_cdk import aws_ecr as ecr
from aws_cdk import aws_ecs as ecs
from aws_cdk import aws_iam as iam
from aws_cdk import aws_logs as logs
from aws_cdk import aws_route53 as route53
from aws_cdk import aws_route53_targets as targets
from aws_cdk import aws_s3 as s3
from aws_cdk import aws_secretsmanager as secretsmanager
from constructs import Construct

API_PORT = 3000


class AppStack(Stack):
    def __init__(
        self,
        scope: Construct,
        construct_id: str,
        *,
        repository: ecr.IRepository,
        secret: secretsmanager.ISecret,
        image_tag: str,
        domain: str | None = None,
        **kwargs,
    ) -> None:
        super().__init__(scope, construct_id, **kwargs)

        vpc = ec2.Vpc(
            self,
            "Vpc",
            max_azs=2,
            nat_gateways=0,
            subnet_configuration=[ec2.SubnetConfiguration(name="public", subnet_type=ec2.SubnetType.PUBLIC)],
        )

        if domain and self.region != "us-east-1":
            raise ValueError(
                "A custom domain needs an ACM certificate in us-east-1 (required by CloudFront). "
                "Deploy with AWS_REGION=us-east-1."
            )

        address = ec2.CfnEIP(self, "ApiAddress", domain="vpc")
        origin_suffix = "compute-1.amazonaws.com" if self.region == "us-east-1" else f"{self.region}.compute.amazonaws.com"
        api_domain = Fn.join("", ["ec2-", Fn.join("-", Fn.split(".", address.attr_public_ip)), f".{origin_suffix}"])

        security_group = ec2.SecurityGroup(self, "ApiSecurityGroup", vpc=vpc)
        cloudfront_prefix_list = ec2.PrefixList.from_lookup(
            self, "CloudFrontOriginFacing", prefix_list_name="com.amazonaws.global.cloudfront.origin-facing"
        )
        security_group.add_ingress_rule(ec2.Peer.prefix_list(cloudfront_prefix_list.prefix_list_id), ec2.Port.tcp(API_PORT))

        role = iam.Role(self, "InstanceRole", assumed_by=iam.ServicePrincipal("ec2.amazonaws.com"))
        role.add_to_policy(iam.PolicyStatement(actions=["ec2:AssociateAddress"], resources=["*"]))

        user_data = ec2.UserData.for_linux()
        user_data.add_commands(
            "echo ECS_ENABLE_TASK_IAM_ROLE_NETWORK_HOST=true >> /etc/ecs/ecs.config",
            'TOKEN=$(curl -s -X PUT http://169.254.169.254/latest/api/token -H "X-aws-ec2-metadata-token-ttl-seconds: 60")',
            'INSTANCE_ID=$(curl -s -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/instance-id)',
            f"aws ec2 associate-address --region {self.region} --allocation-id {address.attr_allocation_id} "
            "--instance-id $INSTANCE_ID --allow-reassociation",
        )

        launch_template = ec2.LaunchTemplate(
            self,
            "ApiLaunchTemplate",
            instance_type=ec2.InstanceType("t3.small"),
            machine_image=ecs.EcsOptimizedImage.amazon_linux2023(),
            role=role,
            security_group=security_group,
            user_data=user_data,
            associate_public_ip_address=True,
            require_imdsv2=True,
            block_devices=[
                ec2.BlockDevice(
                    device_name="/dev/xvda",
                    volume=ec2.BlockDeviceVolume.ebs(30, volume_type=ec2.EbsDeviceVolumeType.GP3, encrypted=True),
                )
            ],
        )
        instances = autoscaling.AutoScalingGroup(
            self,
            "ApiInstances",
            vpc=vpc,
            vpc_subnets=ec2.SubnetSelection(subnet_type=ec2.SubnetType.PUBLIC),
            launch_template=launch_template,
            min_capacity=1,
            max_capacity=1,
        )

        cluster = ecs.Cluster(self, "Cluster", vpc=vpc)
        capacity_provider = ecs.AsgCapacityProvider(
            self,
            "CapacityProvider",
            auto_scaling_group=instances,
            enable_managed_scaling=False,
            enable_managed_termination_protection=False,
        )
        cluster.add_asg_capacity_provider(capacity_provider)

        task_definition = ecs.Ec2TaskDefinition(self, "ApiTask", network_mode=ecs.NetworkMode.HOST)
        task_definition.add_volume(name="mongo-data", host=ecs.Host(source_path="/data/mongo"))
        secret.grant_read(task_definition.task_role)

        mongo = task_definition.add_container(
            "mongo",
            image=ecs.ContainerImage.from_registry("public.ecr.aws/docker/library/mongo:8"),
            memory_limit_mib=768,
            command=["mongod", "--bind_ip", "127.0.0.1", "--wiredTigerCacheSizeGB", "0.25"],
            secrets={
                "MONGO_INITDB_ROOT_USERNAME": ecs.Secret.from_secrets_manager(secret, "MONGO_USERNAME"),
                "MONGO_INITDB_ROOT_PASSWORD": ecs.Secret.from_secrets_manager(secret, "MONGO_PASSWORD"),
            },
            health_check=ecs.HealthCheck(command=["CMD", "mongosh", "--quiet", "--eval", "db.adminCommand('ping')"]),
            logging=ecs.LogDrivers.aws_logs(stream_prefix="mongo", log_retention=logs.RetentionDays.ONE_WEEK),
        )
        mongo.add_mount_points(ecs.MountPoint(container_path="/data/db", source_volume="mongo-data", read_only=False))

        api = task_definition.add_container(
            "api",
            image=ecs.ContainerImage.from_ecr_repository(repository, image_tag),
            memory_limit_mib=768,
            port_mappings=[ecs.PortMapping(container_port=API_PORT)],
            environment={"APP_SECRET_ID": secret.secret_arn, "AWS_REGION": self.region, "MONGO_HOST": "127.0.0.1"},
            logging=ecs.LogDrivers.aws_logs(stream_prefix="api", log_retention=logs.RetentionDays.ONE_WEEK),
        )
        api.add_container_dependencies(
            ecs.ContainerDependency(container=mongo, condition=ecs.ContainerDependencyCondition.HEALTHY)
        )

        service = ecs.Ec2Service(
            self,
            "ApiService",
            cluster=cluster,
            task_definition=task_definition,
            desired_count=1,
            min_healthy_percent=0,
            max_healthy_percent=100,
            circuit_breaker=ecs.DeploymentCircuitBreaker(rollback=True),
            enable_execute_command=True,
            capacity_provider_strategies=[
                ecs.CapacityProviderStrategy(capacity_provider=capacity_provider.capacity_provider_name, weight=1)
            ],
        )

        bucket = s3.Bucket(
            self,
            "ClientBucket",
            block_public_access=s3.BlockPublicAccess.BLOCK_ALL,
            enforce_ssl=True,
            removal_policy=RemovalPolicy.DESTROY,
            auto_delete_objects=True,
        )
        spa_routing = cloudfront.Function(
            self,
            "SpaRouting",
            runtime=cloudfront.FunctionRuntime.JS_2_0,
            code=cloudfront.FunctionCode.from_file(file_path=str(Path(__file__).with_name("spa_routing.js"))),
        )
        api_behavior = cloudfront.BehaviorOptions(
            origin=origins.HttpOrigin(api_domain, protocol_policy=cloudfront.OriginProtocolPolicy.HTTP_ONLY, http_port=API_PORT),
            viewer_protocol_policy=cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
            allowed_methods=cloudfront.AllowedMethods.ALLOW_ALL,
            cache_policy=cloudfront.CachePolicy.CACHING_DISABLED,
            origin_request_policy=cloudfront.OriginRequestPolicy.ALL_VIEWER,
        )

        zone = route53.HostedZone.from_lookup(self, "HostedZone", domain_name=domain) if domain else None
        certificate = (
            acm.Certificate(self, "Certificate", domain_name=domain, validation=acm.CertificateValidation.from_dns(zone))
            if zone
            else None
        )

        distribution = cloudfront.Distribution(
            self,
            "Distribution",
            default_root_object="index.html",
            price_class=cloudfront.PriceClass.PRICE_CLASS_100,
            domain_names=[domain] if domain else None,
            certificate=certificate,
            default_behavior=cloudfront.BehaviorOptions(
                origin=origins.S3BucketOrigin.with_origin_access_control(bucket),
                viewer_protocol_policy=cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
                cache_policy=cloudfront.CachePolicy.CACHING_OPTIMIZED,
                function_associations=[
                    cloudfront.FunctionAssociation(function=spa_routing, event_type=cloudfront.FunctionEventType.VIEWER_REQUEST)
                ],
            ),
            additional_behaviors={"/api/*": api_behavior, "/cable": api_behavior, "/webhooks/*": api_behavior},
        )

        if zone:
            alias = route53.RecordTarget.from_alias(targets.CloudFrontTarget(distribution))
            route53.ARecord(self, "AliasRecord", zone=zone, record_name=domain, target=alias)
            route53.AaaaRecord(self, "AliasRecordIpv6", zone=zone, record_name=domain, target=alias)

        CfnOutput(self, "DistributionDomainName", value=distribution.distribution_domain_name)
        CfnOutput(self, "DistributionId", value=distribution.distribution_id)
        CfnOutput(self, "PublicUrl", value=f"https://{domain or distribution.distribution_domain_name}")
        CfnOutput(self, "ClientBucketName", value=bucket.bucket_name)
        CfnOutput(self, "ClusterName", value=cluster.cluster_name)
        CfnOutput(self, "ServiceName", value=service.service_name)
