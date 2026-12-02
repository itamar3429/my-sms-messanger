# MySMS Messenger

A small SMS messenger built for the City Hive home assignment. Users sign up, send SMS messages through Twilio and see their conversations grouped by phone number. Replies and delivery receipts arrive live.

- `client/`: Angular 22 single page app. See [client/README.md](client/README.md).
- `server/`: Rails 8.1 API on MongoDB. See [server/README.md](server/README.md).

Live demo: [dodmk4wdw9xgf.cloudfront.net](https://dodmk4wdw9xgf.cloudfront.net). Deployment to AWS is described in [infra/README.md](infra/README.md).

## Features

Required

- Send an SMS to any phone number through the Twilio API (due to Twilio restrictions we need to register the phone numbers beforehand).
- Messages are stored in MongoDB per user and shown per conversation, with timestamps in local time.
- New message form with a phone number field, a message field with a 250 character limit and counter, and Clear and Send buttons.

Bonus 1: authentication

- Sign up and log in with Devise, using cookie sessions (no tokens in the browser).
- Each user only sees their own messages.

Bonus 3: webhooks and live updates

- The Twilio status callback marks sent messages as delivered.
- The Twilio incoming message webhook stores replies.
- Both are pushed to the open browser over Action Cable, with no refresh needed.

Extras

- Conversations are grouped by number, with the most recent on top, an unread marker and a search box.
- Messages are added right away as pending. Then they become sent or failed, or delivered after the status callback.
- The layout is responsive: on small screens the chat takes the whole page and has a back button.

## Repository layout

```
.
├── client/              Angular app
├── server/              Rails API
├── infra/               AWS CDK app (Python) and deploy.sh
├── docker-compose.yml   mongodb, server, client
├── server.env.example   server settings template
└── client.env.example   client settings template
```

## Quick start (Docker Compose)

```sh
cp server.env.example server.env
cp client.env.example client.env
# fill in server.env (see below)
docker compose up --build
```

Compose starts the services in this order:

1. `mongodb`.
2. `server`, once MongoDB is healthy.
3. `client`, once `GET /api/health` on the server succeeds.

| Service | URL |
| --- | --- |
| Client | http://localhost:4200 |
| Server | http://localhost:3000 |
| MongoDB | mongodb://localhost:27017 |

The source folders are mounted into the containers and reload on change. After client dependencies change, refresh the `node_modules` volume with `docker compose run --rm --no-deps client npm ci`.

## Environment files

`server.env` and `client.env` are git ignored. Create them from the `.example` files.

`server.env`

| Variable | Purpose |
| --- | --- |
| `RAILS_ENV` | Rails environment (`development`) |
| `PORT` | Port Puma listens on |
| `RAILS_MAX_THREADS` | Puma thread count |
| `MONGODB_URI` | Development database |
| `MONGODB_TEST_URI` | Test database used by RSpec |
| `CLIENT_ORIGIN` | Client origin allowed by CORS and Action Cable |
| `TWILIO_ACCOUNT_SID` | Twilio account SID |
| `TWILIO_AUTH_TOKEN` | Twilio auth token, also used to validate webhook signatures |
| `TWILIO_FROM_NUMBER` | Your Twilio phone number in E.164 format, the sender of every SMS |
| `TWILIO_WEBHOOK_BASE_URL` | Public base URL of the server (your ngrok URL), used for the status callback and signature checks |

`client.env`

| Variable | Purpose |
| --- | --- |
| `NG_APP_API_URL` | Server base URL. The client calls `{NG_APP_API_URL}/api/...` and Action Cable at `{NG_APP_API_URL}/cable`. In production it is empty, so the calls are relative. |

The MongoDB credentials in compose default to `root` / `example`. You can override them with `MONGO_ROOT_USERNAME`, `MONGO_ROOT_PASSWORD` and `MONGO_DATABASE`, and the host ports with `MONGO_PORT`, `SERVER_PORT` and `CLIENT_PORT`.

## Twilio setup

1. Copy the Account SID, Auth Token and your Twilio phone number into `server.env`.
2. Every SMS is sent from `TWILIO_FROM_NUMBER`.
3. On a trial account Twilio only delivers to verified phone numbers, so verify the recipients in the Twilio console first.
4. Trial accounts also come with their own limits, for example a trial prefix on the message text. Depending on the account and destination, Twilio may restrict what can be sent. Check the Twilio console if a message fails.

## Webhooks with ngrok

Twilio has to reach the server from the internet for delivery receipts and replies.

1. Run `ngrok http 3000` and put the https URL in `TWILIO_WEBHOOK_BASE_URL`, for example `https://your-subdomain.ngrok-free.app`. Restart the server.
2. Incoming messages: in the Twilio console, set "A message comes in" on your phone number (or the trial messaging webhook) to `POST {TWILIO_WEBHOOK_BASE_URL}/webhooks/twilio/incoming_message`.
3. Delivery status: there is nothing to configure. The server sends `statusCallback` with every SMS, pointing to `{TWILIO_WEBHOOK_BASE_URL}/webhooks/twilio/message_status`.
4. Both endpoints check the `X-Twilio-Signature` header against `TWILIO_AUTH_TOKEN` and the public URL, and reject anything else with 403.
5. Registration sets each user's phone number from `TWILIO_FROM_NUMBER`. Replies to that number are stored for every user with that number.

## Running tests

Server (RSpec, needs MongoDB). Twilio is stubbed, so no SMS is sent:

```sh
docker compose exec server bundle exec rspec
# or locally, against the compose MongoDB
cd server
MONGODB_TEST_URI="mongodb://root:example@localhost:27017/city_hive_test?authSource=admin" bundle exec rspec
```

Client (Vitest):

```sh
cd client
nvm use && npm ci
npx ng test --watch=false
```

## Design choices

- **Chats instead of a form and a list.** The wireframe shows a single form next to a message list. This app uses a chat view per phone number instead and keeps the same functions:
  - the phone and message form lives in the New message dialog, with the 250 character limit and counter and the Clear button;
  - the chat composer has the same limit;
  - the chat header shows the phone number and its message count.
- **Email as the username.** Devise authenticates by email, and the email is the login name.
- **Action Cable with the async adapter.** It runs in development and production, so the app runs as a single process without Redis. With more than one server process, it would need a shared adapter such as Redis.
- **One origin in production.** CloudFront serves the client and forwards `/api/*`, `/cable` and `/webhooks/*` to the API, so local development and production use the same paths.
