import os

import aws_cdk as cdk

from city_hive.app_stack import AppStack
from city_hive.base_stack import BaseStack

app = cdk.App()
env = cdk.Environment(account=os.environ.get("CDK_DEFAULT_ACCOUNT"), region=os.environ.get("AWS_REGION", "us-east-1"))
base = BaseStack(app, "CityHiveBase", env=env)
AppStack(
    app,
    "CityHive",
    repository=base.repository,
    secret=base.secret,
    image_tag=app.node.try_get_context("imageTag") or "latest",
    domain=app.node.try_get_context("domain"),
    env=env,
)
app.synth()
