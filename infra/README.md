# MySMS Messenger on AWS

AWS CDK app (Python) that runs MySMS Messenger behind one CloudFront distribution. The region is `AWS_REGION`, and it defaults to `us-east-1`.

```
Browser / Twilio
      │ https://<id>.cloudfront.net  (or your domain)
      ▼
CloudFront ─── default (/*) ──────────────► S3 bucket (private, OAC): Angular build
      │         SPA routing: CloudFront Function rewrites paths without a dot to /index.html
      │
      └── /api/*, /cable, /webhooks/* ─────► EC2 instance (Elastic IP), port 3000, HTTP
                                              │  security group: port 3000 only from the
                                              │  CloudFront origin-facing prefix list
                                              ▼
                                      ECS task (host network)
                                      ├── api:   Rails + Puma (image from ECR)
                                      └── mongo: mongo:8 on 127.0.0.1, data in /data/mongo on the instance volume

Secrets Manager: one JSON secret, loaded by the API at boot and used for the Mongo user
```

## Stacks

- **`CityHiveBase`**
  - ECR repository for the API image.
  - The app secret.

  It is deployed first, so the image can be pushed and the secret filled before the API starts.
- **`CityHive`**: everything else.
  - **Network:** a VPC with public subnets only (no NAT), and an Elastic IP.
  - **Compute:** an ECS cluster with one `t3.small` ECS-optimized Amazon Linux 2023 instance (Auto Scaling group with min = max = 1, used as a capacity provider), running one service with one task.
  - **Front end:** the client bucket, the CloudFront distribution and its function.

  The image tag comes from `-c imageTag=...`. The optional domain comes from `-c domain=...`. ECS Exec is enabled for one-off Rails commands.

### Design notes

- **Stable origin.**
  - CloudFront needs a DNS name for its origin. The stack allocates an Elastic IP and uses its public DNS name as the origin (`ec2-1-2-3-4.compute-1.amazonaws.com` in `us-east-1`, or `ec2-1-2-3-4.<region>.compute.amazonaws.com` in other regions).
  - The instance attaches the Elastic IP to itself at boot (user data), so a replaced instance keeps the same origin.
- **Networking.**
  - The task uses `host` network mode, so the API reaches Mongo on `127.0.0.1:27017`.
  - Mongo binds to `127.0.0.1` only, and the security group only opens port 3000, only to CloudFront.
  - The security group looks up CloudFront's managed origin-facing prefix list (`com.amazonaws.global.cloudfront.origin-facing`) for the region. The result is cached in `cdk.context.json`, which is gitignored. Leave it uncommitted: it is account-specific (availability zones) and is created on the first `cdk synth` or `cdk deploy` in the target account. Later synths reuse the cache and need no further lookups.
- **Mongo data.**
  - Mongo's data lives in `/data/mongo` on the instance's 30 GiB encrypted gp3 root volume, so it survives task restarts and deployments.
  - It is lost if the instance is replaced. That is acceptable for a demo. Moving it to a separate EBS volume or MongoDB Atlas is the next step.
- **One secret.**
  - The secret holds `MONGO_USERNAME`, a generated `MONGO_PASSWORD`, `SECRET_KEY_BASE`, the Twilio values, `TWILIO_WEBHOOK_BASE_URL`, `CLIENT_ORIGIN` and `NG_APP_API_URL`.
  - The Mongo container gets the user and password through ECS secrets.
  - The API loads the whole secret at boot (`APP_SECRET_ID`) and builds its MongoDB URI from the same two keys, so the two can't drift.
- **API behaviors.**
  - Caching is disabled and all methods are allowed.
  - They use the managed `AllViewer` origin request policy, which forwards every header (including `Host`, `Origin`, `X-Twilio-Signature` and the WebSocket upgrade headers), cookies and query strings.
  - Forwarding `Host` keeps the public host in Rails, so `request.original_url` matches the URL Twilio signed.
- **SPA routing.** It is a CloudFront Function on the default behavior only, so API errors are passed through as they are.
- **Public URL.**
  - Without a domain, the public URL is the CloudFront domain, which is only known after deploy.
  - The deploy script writes it into the secret as `CLIENT_ORIGIN` and `TWILIO_WEBHOOK_BASE_URL` and restarts the service. That avoids a circular dependency in the stack.
- **Optional domain.**
  - With `DOMAIN=example.com`, the stack looks up the Route 53 hosted zone with that name, creates an ACM certificate in `us-east-1` (validated through DNS), adds the domain to CloudFront, and creates A and AAAA alias records.
  - The domain has to be the hosted zone name. A custom domain is only supported when `AWS_REGION` is `us-east-1`, because CloudFront requires the certificate in that region. The stack raises a clear error otherwise, rather than adding a second stack just for the certificate.

## Prerequisites

- AWS CLI v2 signed in to the target account, plus Docker, Node (`nvm use` in `client/`), Python 3, `jq` and `openssl`.
- The local compose stack works (the deploy script runs the server tests through it), and `server.env` exists.
- The CDK venv:

```sh
cd infra
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python -m unittest discover -s tests -t .
npx aws-cdk@2 synth
```

## Deploy

```sh
infra/deploy.sh                 # from the repo root
# or: ./deploy.sh               # from infra/
# or: AWS_REGION=eu-west-1 infra/deploy.sh
# or: DOMAIN=example.com infra/deploy.sh
```

The script works from the repo root or from `infra/`. It always resolves paths from its own location.

The script:

1. Runs the server tests (in compose) and the client tests.
2. Asks for confirmation.
3. Bootstraps CDK in `$AWS_REGION` (safe to repeat).
4. Deploys `CityHiveBase`. If the secret has no `SECRET_KEY_BASE`, the script generates one.
5. Writes any of `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_FROM_NUMBER` that are set in the environment into the secret, then stops if any of them is still empty in the secret.
6. Builds the API image for `linux/amd64` and pushes it to ECR with a `<git sha>-<timestamp>` tag.
7. Deploys `CityHive` with that tag.
8. Writes the public URL into the secret as `CLIENT_ORIGIN` and `TWILIO_WEBHOOK_BASE_URL` if it changed, and forces a new ECS deployment.
9. Builds the client with `API_URL` set to `NG_APP_API_URL` from the secret (empty, so calls are relative), syncs it to S3 and invalidates CloudFront.

First deploy:

1. Run the script with the Twilio values in the environment, for example `set -a; source server.env; set +a; infra/deploy.sh`. The script writes them into the secret.
2. Or run `infra/deploy.sh` without them: it deploys `CityHiveBase` and stops. Then fill `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_FROM_NUMBER` in the secret from the `CityHiveBase` `SecretArn` output, and run it again.
3. When the deploy finishes, the script prints the public URL.
4. In the Twilio console, set "A message comes in" on your number (or the trial messaging webhook) to `POST https://<public url>/webhooks/twilio/incoming_message`. The delivery status callback is sent with every SMS, so it needs no setup.
5. Sign up in the app. Each new account gets `TWILIO_FROM_NUMBER` as its phone number, so replies to that number reach every registered user.

## Cost (us-east-1, rough)

| Item | Per month |
| --- | --- |
| EC2 `t3.small` on demand | about $15 |
| EBS gp3 30 GiB | about $2.40 |
| Elastic IP (public IPv4) | about $3.60 |
| Secrets Manager (one secret) | $0.40 |
| CloudFront, S3, ECR, CloudWatch Logs | under $1 at demo traffic |
| Route 53 hosted zone (only with a domain) | $0.50 |

That is about $22 a month, or about $5 for a 7-day trial. It fits the $100 budget, and free tier credits may cover it.

## Teardown

```sh
cd infra
npx aws-cdk@2 destroy CityHive CityHiveBase
```

This removes:

- the instance and its data volume (Mongo data included);
- the Elastic IP;
- the distribution;
- the bucket and its objects;
- the ECR repository and its images;
- the secret (scheduled for deletion by Secrets Manager).

The CloudWatch log groups are kept. Delete them in the console if you don't need them. The CDK bootstrap stack (`CDKToolkit`) stays as well.

## Adding a domain later

1. Create or transfer a Route 53 hosted zone for the domain.
2. Run `DOMAIN=example.com infra/deploy.sh`. The script writes the new public URL into the secret and restarts the API.
3. Update the Twilio webhook URL.
