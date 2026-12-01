# MySMS Messenger server

Rails API for MySMS Messenger. It authenticates users, sends SMS through Twilio, stores messages in MongoDB, receives Twilio webhooks and pushes updates to the browser over Action Cable.

## Stack

- Rails 8.1 in API mode, Ruby 4.0
- Mongoid 9 (MongoDB)
- Devise with cookie sessions (`_city_hive_session`)
- rack-cors, with credentials allowed for `CLIENT_ORIGIN`
- twilio-ruby: sending SMS, TwiML replies and webhook signature checks
- phonelib: phone number validation and normalization
- Action Cable: `async` adapter in development and production, `test` adapter in tests
- RSpec

## Models

- **`User`**: Devise (`database_authenticatable`, `registerable`, `validatable`), with `email`, `name` (required) and an optional `phone_number`.
  - The phone number is the user's Twilio number and is used to route incoming messages to them.
  - `has_many :messages`.
  - The JSON output leaves out `encrypted_password`.
- **`Message`**: belongs to a user.
  - Fields: `phone_number`, `body`, `status` and `twilio_sid`.
  - `status` is one of `pending`, `sent`, `delivered`, `failed` or `received`.
  - `body` is required and limited to `Message::BODY_MAX_LENGTH` (250) characters, except for received messages.
  - `broadcast(type)` pushes the message to its user over `MessagesChannel`.
- **`PhoneNumber.normalize`**: parses any input with phonelib. It returns E.164 (`+18777804236`), or `nil` when the number is invalid. Phone numbers are normalized on assignment, so an invalid number fails validation with "is invalid".

## API

All endpoints use JSON. The messages endpoints need a signed in session cookie.

| Method | Path | Description |
| --- | --- | --- |
| POST | `/auth` | Sign up: `{ user: { name, email, password } }` |
| POST | `/auth/sign_in` | Log in: `{ user: { email, password } }` |
| DELETE | `/auth/sign_out` | Log out |
| GET | `/auth/me` | Current user, or 401 |
| GET | `/messages` | The user's messages, newest first. Optional `phone_number` filter. |
| GET | `/messages/phone_numbers` | The user's phone numbers, most recently active first |
| POST | `/messages` | Send an SMS: `{ message: { phone_number, body } }` |
| POST | `/webhooks/twilio/message_status` | Twilio status callback. `delivered` updates the message. |
| POST | `/webhooks/twilio/incoming_message` | Twilio incoming SMS. Stores a `received` message for the user with that Twilio number and replies with empty TwiML. |
| GET | `/cable` | Action Cable. `MessagesChannel` streams `new_message` and `message_update` events to the signed in user. |
| GET | `/health` | App and MongoDB status, used by the compose healthcheck |
| GET | `/up` | Rails health check |

Devise also defines its other `registerable` routes under `/auth` (edit, update, cancel).

### Error responses

- `401`: not signed in.
- `422` with `{ errors: { field: [messages] } }`: validation failed (for example an invalid phone number, an empty body or a body over 250 characters). Nothing is sent to Twilio.
- `502` with `{ error: "Failed to send the SMS message", message: {...} }`: the message was saved, but Twilio rejected it. The message is returned with status `failed`, so the client can show it.
- `403` from the webhooks when the Twilio signature is invalid.

## Services

- **`TwilioSmsSender#send_sms(to:, body:)`** sends from `TWILIO_FROM_NUMBER`. When `TWILIO_WEBHOOK_BASE_URL` is set, it adds a `status_callback` to the status webhook. Twilio errors are logged and raised as `SmsDeliveryError`.
- **`SmsDeliveryError`** has the default message "Failed to send the SMS message". `MessagesController` turns it into the 502 response above.
- **`TwilioSignatureVerification`** is a controller concern. It validates `X-Twilio-Signature` with `TWILIO_AUTH_TOKEN`, using the public URL `TWILIO_WEBHOOK_BASE_URL` + path when set.

## Environment

| Variable | Purpose |
| --- | --- |
| `RAILS_ENV`, `PORT`, `RAILS_MAX_THREADS` | Rails and Puma settings |
| `MONGODB_URI` | Database for development and production |
| `MONGODB_TEST_URI` | Database for RSpec |
| `CLIENT_ORIGIN` | Allowed origin for CORS and Action Cable (default `http://localhost:4200`) |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` | Twilio credentials |
| `TWILIO_FROM_NUMBER` | Sender number in E.164 format |
| `TWILIO_WEBHOOK_BASE_URL` | Public URL of the server (for example ngrok), used for status callbacks and signature checks |

With Docker Compose these come from `server.env` in the repository root. See `server.env.example`.

## Running locally

With Docker (from the repository root):

```sh
docker compose up --build
docker compose exec server bin/rails console
```

Without Docker (needs Ruby from `.ruby-version` and a MongoDB):

```sh
bundle install
MONGODB_URI="mongodb://localhost:27017/city_hive_development" bin/rails server
```

## Tests

Twilio is replaced with test doubles, so the specs never send an SMS.

```sh
docker compose exec server bundle exec rspec
# or locally
MONGODB_TEST_URI="mongodb://root:example@localhost:27017/city_hive_test?authSource=admin" bundle exec rspec
```

The specs cover the auth endpoints, the messages API, the webhooks with their signature checks, the Action Cable connection, phone number normalization and the health check.
