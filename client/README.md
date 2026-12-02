# MySMS Messenger client

Angular single page app for MySMS Messenger. Users log in, see their conversations by phone number, send SMS messages and get replies and delivery updates live.

## Stack

- Angular 22: standalone components, zoneless change detection, signal inputs and outputs, `OnPush`, typed reactive forms.
- Angular Material 22 with Material Symbols Rounded icons.
- NgRx SignalStore (`@ngrx/signals`) for state, with `@ngrx/operators`.
- `@rails/actioncable` for live updates from the server.
- Vitest (through `ng test`) with jsdom.

## Structure

```
src/
├── app/
│   ├── core/       shared infrastructure
│   ├── user/       authentication
│   └── messages/   the messenger
├── breakpoints.scss
└── env.d.ts        declares the API_URL build constant
```

`core/`

- `credentials.interceptor.ts` sends cookies (`withCredentials`) on every request to the API, so the Devise session cookie is used.
- `cable-consumer.ts` is the `CABLE_CONSUMER` injection token. It creates the Action Cable consumer at `{API_URL}/cable` with `ws`/`wss`.
- `api-error-message.ts` turns Rails error responses into a readable message.

`user/`

- `user.store.ts` (`UserStore`, root) holds the current user. It loads it at startup (`GET /api/auth/me`) and handles log in, sign up and log out.
- `user.guards.ts`: `authenticatedGuard` protects the main page and `guestGuard` protects the login page.
- `login-page`, `auth-form`: log in and sign up with name, email and password.
- `user-header` is the top bar with the user's name and a log out button.

`messages/`

- `messages.store.ts` (`MessagesStore`, provided by the main page) is the single place that talks to the messages API.
  - **Selection and loading:** the selected number comes from the `phone` query param (`/?phone=%2B18777804236`), so a chat can be linked and survives a reload. The store loads the phone numbers and the messages of the selected number.
  - **Sending:** sending adds a pending message right away, then replaces it with the server's copy (sent or failed).
  - **Errors:** send errors from the dialog and from the chat are kept apart.
  - **Live updates:** the store subscribes to `MessagesChannel`. New messages and status updates are applied to the open chat. The number moves to the top of the list, and numbers that aren't open get an unread marker.
- `message.ts`: message types and `MESSAGE_BODY_MAX_LENGTH` (250).
- `main-page`: the layout, with the phone number list and actions on the left and the chat on the right.
- `phone-number-list`, `phone-number-list-item`: the conversations, most recent first, with a "New" marker for unread.
- `contact-search` filters the phone number list.
- `new-message-button`, `new-message-dialog`: a form with a phone number and a message, a counter, and Clear, Cancel and Send buttons.
- `chat-view`: the header (number and message count), the message list and the composer. Shows `empty-chat` when nothing is selected.
- `message-list`, `message-bubble`: the messages, with the local time and a status icon (pending, sent, delivered, failed).
- `message-composer`: a text box and send button with the 250 character limit. Enter sends.

Responsive layout: `src/breakpoints.scss` defines `$small-screen` (up to 1024px). Below it, the page shows either the conversation list or the open chat, and the chat has a back button.

## Configuration

`API_URL` is a build time constant set through the `define` option in `angular.json`. Its default is `http://localhost:3000`. In Docker it comes from `NG_APP_API_URL` in `client.env`, which `Dockerfile.dev` passes to `ng serve --define`. The client calls `{API_URL}/api/...` and Action Cable at `{API_URL}/cable`. In production `API_URL` is empty, so the calls are relative to the CloudFront domain.

## Commands

```sh
nvm use                     # Node version from .nvmrc
npm ci
npx ng serve                # http://localhost:4200
npx ng test --watch=false   # Vitest
npx ng build                # production build into dist/client
```

Override the API URL locally with `npx ng serve --define "API_URL='http://localhost:3000'"`.
