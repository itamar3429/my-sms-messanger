import unittest

import aws_cdk as cdk
from aws_cdk.assertions import Match, Template

from city_hive.app_stack import API_PORT, AppStack
from city_hive.base_stack import BaseStack

ACCOUNT = "111111111111"
PREFIX_LIST_ID = "pl-test"


def context(region: str) -> dict:
    key_app = cdk.App()
    key_stack = cdk.Stack(key_app, "Key", env=cdk.Environment(account=ACCOUNT, region=region))
    prefix_list_key = cdk.ContextProvider.get_key(
        key_stack,
        provider="cc-api-provider",
        props={
            "typeName": "AWS::EC2::PrefixList",
            "propertyMatch": {"PrefixListName": "com.amazonaws.global.cloudfront.origin-facing"},
            "propertiesToReturn": ["PrefixListId"],
            "expectedMatchCount": "exactly-one",
        },
    ).key
    return {
        f"availability-zones:account={ACCOUNT}:region={region}": [f"{region}a", f"{region}b"],
        prefix_list_key: [{"PrefixListId": PREFIX_LIST_ID}],
    }


def app_stack(region: str) -> AppStack:
    env = cdk.Environment(account=ACCOUNT, region=region)
    app = cdk.App(context=context(region))
    base = BaseStack(app, "Base", env=env)
    return AppStack(app, "App", repository=base.repository, secret=base.secret, image_tag="test", env=env)


class AppStackTest(unittest.TestCase):
    def setUp(self):
        self.template = Template.from_stack(app_stack("us-east-1"))

    def test_api_port_is_only_open_to_cloudfront(self):
        self.template.resource_count_is("AWS::EC2::SecurityGroupIngress", 1)
        self.template.has_resource_properties(
            "AWS::EC2::SecurityGroupIngress",
            {"SourcePrefixListId": PREFIX_LIST_ID, "FromPort": API_PORT, "ToPort": API_PORT},
        )

    def test_api_paths_go_to_the_api_without_caching(self):
        distributions = self.template.find_resources("AWS::CloudFront::Distribution")
        distribution = next(iter(distributions.values()))["Properties"]["DistributionConfig"]
        self.assertEqual(
            sorted(behavior["PathPattern"] for behavior in distribution["CacheBehaviors"]),
            ["/api/*", "/cable", "/webhooks/*"],
        )
        self.assertNotIn("CustomErrorResponses", distribution)

    def test_without_a_domain_there_is_no_certificate_or_dns(self):
        self.template.resource_count_is("AWS::CertificateManager::Certificate", 0)
        self.template.resource_count_is("AWS::Route53::RecordSet", 0)
        self.template.has_output("PublicUrl", {"Value": Match.any_value()})

    def test_a_non_us_east_1_region_uses_the_regional_compute_domain(self):
        template = Template.from_stack(app_stack("eu-west-1"))
        distribution = next(iter(template.find_resources("AWS::CloudFront::Distribution").values()))
        origins = distribution["Properties"]["DistributionConfig"]["Origins"]
        domain_names = [origin["DomainName"] for origin in origins]
        self.assertTrue(any("eu-west-1.compute.amazonaws.com" in str(name) for name in domain_names))


if __name__ == "__main__":
    unittest.main()
