#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TAG="$(git -C "$ROOT" rev-parse --short HEAD)-$(date +%Y%m%d%H%M%S)"
export AWS_REGION="${AWS_REGION:-us-east-1}"
export CDK_DEFAULT_REGION="$AWS_REGION"

CONTEXT=(-c "imageTag=$TAG")
if [[ -n "${DOMAIN:-}" ]]; then
  CONTEXT+=(-c "domain=$DOMAIN")
fi

cdk() {
  (cd "$ROOT/infra" && npx --yes aws-cdk@2 "$@" "${CONTEXT[@]}")
}

output() {
  aws cloudformation describe-stacks --stack-name "$1" \
    --query "Stacks[0].Outputs[?OutputKey=='$2'].OutputValue" --output text
}

secret_value() {
  aws secretsmanager get-secret-value --secret-id "$SECRET_ARN" --query SecretString --output text
}

update_secret() {
  secret_value | jq -c "$1" |
    aws secretsmanager put-secret-value --secret-id "$SECRET_ARN" --secret-string file:///dev/stdin > /dev/null
}

echo "Running server tests"
docker compose -f "$ROOT/docker-compose.yml" --project-directory "$ROOT" run --rm -e RAILS_ENV=test server bundle exec rspec

echo "Running client tests"
(cd "$ROOT/client" && npm ci && npx ng test --watch=false)

ACCOUNT="$(aws sts get-caller-identity --query Account --output text)"
read -r -p "Deploy City Hive ($TAG) to AWS account $ACCOUNT in $AWS_REGION? [y/N] " answer
[[ "$answer" == "y" ]] || exit 1

cdk bootstrap "aws://$ACCOUNT/$AWS_REGION"
cdk deploy CityHiveBase
REPOSITORY_URI="$(output CityHiveBase RepositoryUri)"
SECRET_ARN="$(output CityHiveBase SecretArn)"

if [[ -z "$(secret_value | jq -r '.SECRET_KEY_BASE')" ]]; then
  SECRET_KEY_BASE="$(openssl rand -hex 64)" update_secret '.SECRET_KEY_BASE = env.SECRET_KEY_BASE'
fi

for key in TWILIO_ACCOUNT_SID TWILIO_AUTH_TOKEN TWILIO_FROM_NUMBER; do
  if [[ -n "${!key:-}" ]]; then
    update_secret ".$key = env.$key"
  fi
done

if secret_value | jq -e '[.TWILIO_ACCOUNT_SID, .TWILIO_AUTH_TOKEN, .TWILIO_FROM_NUMBER] | any(. == "")' > /dev/null; then
  echo "Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM_NUMBER in your environment or in the secret $SECRET_ARN and run this script again." >&2
  exit 1
fi

echo "Building and pushing the API image $TAG"
docker build --platform linux/amd64 -t "$REPOSITORY_URI:$TAG" "$ROOT/server"
aws ecr get-login-password | docker login --username AWS --password-stdin "${REPOSITORY_URI%%/*}"
docker push "$REPOSITORY_URI:$TAG"

cdk deploy CityHive
PUBLIC_URL="$(output CityHive PublicUrl)"

if [[ "$(secret_value | jq -r '.CLIENT_ORIGIN')" != "$PUBLIC_URL" ]]; then
  echo "Writing $PUBLIC_URL into the secret and restarting the API"
  PUBLIC_URL="$PUBLIC_URL" update_secret '.CLIENT_ORIGIN = env.PUBLIC_URL | .TWILIO_WEBHOOK_BASE_URL = env.PUBLIC_URL'
  CLUSTER="$(output CityHive ClusterName)"
  SERVICE="$(output CityHive ServiceName)"
  aws ecs update-service --cluster "$CLUSTER" --service "$SERVICE" --force-new-deployment > /dev/null
  aws ecs wait services-stable --cluster "$CLUSTER" --services "$SERVICE"
fi

echo "Building and uploading the client"
NG_APP_API_URL="$(secret_value | jq -r '.NG_APP_API_URL')"
(cd "$ROOT/client" && npx ng build --define "API_URL='$NG_APP_API_URL'")
aws s3 sync "$ROOT/client/dist/client/browser" "s3://$(output CityHive ClientBucketName)" --delete
aws cloudfront create-invalidation --distribution-id "$(output CityHive DistributionId)" --paths "/*" > /dev/null

echo "Deployed to $PUBLIC_URL"
echo "Twilio incoming message webhook: $PUBLIC_URL/webhooks/twilio/incoming_message"
