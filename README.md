# Postmortem

Open-source SMS marketing for Shopify stores. Collect subscribers with real consent, send campaigns, run welcome and abandoned cart flows, and keep STOP, quiet hours and frequency caps handled for you. You bring your own Twilio account. You own your data. It is one Next.js app and one SQLite file.

![Demo](docs/demo.gif)

![Postmortem dashboard](docs/dashboard.png)

![Campaign composer](docs/composer.png)

Status: v0.1. It works end to end, and plenty is still rough. See [What is not done yet](#what-is-not-done-yet).

## Quick start

```bash
pnpm install
cp .env.example .env.local   # optional, everything works with no keys
pnpm seed                    # demo store: Northbound Coffee Co., ~3,700 subscribers, 90 days of sends and orders
                             # (refuses a non-empty database; `pnpm seed --reset` wipes and reseeds)
pnpm dev                     # http://localhost:3200
```

With no keys set, the app runs in **dry run** mode: every outgoing text is printed to the console and saved in the Messages page instead of being sent. You can try the full loop in the browser:

1. Go to **Subscribers**, use "Simulate an inbound text": from `+15555550199` send `JOIN`. You get a "Reply Y to confirm" text in the outbox.
2. Send `Y` from the same number. The subscriber is confirmed and the welcome flow goes out.
3. Go to **Campaigns**, open one (or make a new one), click **Send now**.
4. Back in Subscribers, send `STOP` from that number. It is unsubscribed, added to the suppression list, and gets one confirmation reply.
5. Check **Consent log** for the full record.

Or run the whole thing as a script against a throwaway database:

```bash
pnpm demo
```

## Running it for real

1. Set Twilio keys (below). The app switches from dry run to Twilio automatically.
2. In Twilio, set your number's (or Messaging Service's) incoming message webhook to `POST https://your-app/api/twilio/inbound`.
3. Call `POST https://your-app/api/cron/tick` every minute (Vercel Cron, GitHub Actions, or `crontab` with `curl`). That sends scheduled campaigns, flow messages and anything held by quiet hours. For a long running server, `pnpm tick --loop` does the same.
4. Connect Shopify (below) and paste the signup embed into your theme.
5. Set `ADMIN_PASSWORD`. Without it the admin pages are open to anyone who can reach the server.

SQLite is fine for a single server. If you deploy somewhere with an ephemeral disk, point `DATABASE_PATH` at a persistent volume.

## Environment variables

All optional. See `.env.example`.

| Variable | What it does |
| --- | --- |
| `APP_URL` | Public URL of the app. Used for webhooks, the embed snippet and OAuth. Default `http://localhost:3200` |
| `STORE_NAME` | Your store name, used in opt-in, HELP and STOP replies |
| `DATABASE_PATH` | SQLite file. Default `./data/sms.db` |
| `ADMIN_PASSWORD` | Basic auth for the admin pages (any username) |
| `SMS_PROVIDER` | `twilio` or `dryrun`. Defaults to `twilio` when Twilio keys are set |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` | Your Twilio account |
| `TWILIO_FROM_NUMBER` or `TWILIO_MESSAGING_SERVICE_SID` | Who the texts come from |
| `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET`, `SHOPIFY_SCOPES` | Shopify app credentials for OAuth install and webhook verification |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | AI copy suggestions. Default model `claude-sonnet-5-5` |
| `WIREFLOW_API_KEY`, `WIREFLOW_IMAGE_MODEL` | MMS image generation. Default model `flux-schnell` |
| `JOIN_KEYWORDS` | Comma separated keywords that start an opt-in. Default `JOIN` |
| `DEFAULT_TIMEZONE` | Used when a subscriber has no timezone. Default `America/New_York` |
| `QUIET_HOURS_START`, `QUIET_HOURS_END` | Local hours when marketing texts wait. Default 21 to 8 |
| `FREQUENCY_CAP_COUNT`, `FREQUENCY_CAP_DAYS` | Max marketing texts per number per window. Default 4 per 7 days |
| `SEND_RATE_PER_SECOND` | Pacing for the sending number. Default 1 (a typical 10DLC long code rate) |
| `CRON_SECRET` | If set, `/api/cron/tick` requires `Authorization: Bearer <secret>` |

## Features

**Subscribers**
- Double opt-in for every path: web form, embed, keyword text, manual add. Nothing marketing is sent until the person replies Y.
- Keyword join: text `JOIN` (or your own keywords) to your number.
- Embeddable signup form: one `<script>` tag, shown on the Settings page.
- Hosted signup page at `/join`.
- Consent log: append only, with timestamp, source, the exact consent text shown, IP and user agent.

**Sending**
- Twilio with your own keys, plain REST, no SDK.
- Dry run provider for development and demos.
- STOP, STOPALL, UNSUBSCRIBE, CANCEL, END, QUIT, OPTOUT, REVOKE: unsubscribe, suppress, one confirmation reply.
- HELP and INFO: help reply. START and UNSTOP: opt back in.
- Suppression list that overrides everything else.
- Quiet hours by each recipient's timezone. Messages wait and go out when the window ends.
- Frequency cap per number.
- Send pacing per sending number.
- "Reply STOP to opt out" appended to marketing texts that do not mention STOP.
- Every check runs at the moment of sending, not when the message was queued, so an opt-out right before a send is honored.

**Campaigns**
- Compose with `{{first_name}}`, optional MMS image.
- Segments: all subscribers, bought a product (id or title match), no order in N days (includes people who never ordered).
- Save as draft, schedule, or send now. Per campaign results by status and skip reason.

**Flows**
- Welcome: after opt-in is confirmed.
- Abandoned cart: from the Shopify `checkouts/create` webhook, with a delay you set. Cancelled when the order arrives.

**Shopify**
- OAuth install (`/api/shopify/install?shop=your-store.myshopify.com`) that verifies HMAC and state, stores the token and registers webhooks.
- Webhooks at `/api/shopify/webhooks` for `checkouts/create`, `checkouts/update` and `orders/create`, verified with your app secret.
- Orders are matched to subscribers by phone for segments and attribution.
- No OAuth app? Create a custom app in your Shopify admin, add the three webhooks by hand pointing at `/api/shopify/webhooks`, set `SHOPIFY_API_SECRET` to its secret, and register the shop on the Settings page.

**AI**
- Copy suggestions from Anthropic (`claude-sonnet-5-5`). Without a key you get example copy.
- MMS images from Wireflow. Without a key you get a placeholder image and a link to get a free key.

No telemetry. The app only calls Twilio, Shopify, Anthropic and Wireflow, and only when you set their keys.

## Compliance

**You are responsible for your own compliance.** That includes the TCPA, CTIA guidelines, carrier rules, 10DLC brand and campaign registration (or toll-free verification), state laws such as Florida's and Oklahoma's mini TCPA rules, and the laws of any other country you text. This software is a tool, not legal advice, and using it does not make your program compliant. Talk to a lawyer before you text customers.

What the tool does to help:

- Requires an explicit consent checkbox on web signups and stores the exact consent text with every record.
- Double opt-in on every signup path.
- An append-only consent log you can export.
- Honors standard opt-out keywords immediately and keeps a suppression list that blocks all future sends to that number.
- Sends HELP replies with your store name.
- Holds marketing texts during quiet hours in the recipient's local time (default 9pm to 8am).
- Frequency caps and send pacing.
- Adds opt-out language to marketing texts.
- Re-checks consent, suppression, quiet hours and the cap right before each send.

What it does not do: register your 10DLC brand or campaign, check your message content, know which state or country a number belongs to beyond the timezone you store, or keep records for any set retention period. Back up your database.

## Powered by Wireflow

MMS images are made with [Wireflow](https://www.wireflow.ai/?utm_source=github&utm_medium=oss&utm_campaign=sms), an AI creative platform with image, video and audio models behind one API. It is the default media provider here. [Get a free key](https://www.wireflow.ai/?utm_source=github&utm_medium=oss&utm_campaign=sms), set `WIREFLOW_API_KEY`, and the "Generate image" button in the campaign composer makes product shots for your texts. Want a different provider? Add one in `src/lib/media/`.

## Project layout

```
src/lib/brand.ts        product name, in one place
src/lib/send.ts         queue, compliance gate, dispatcher
src/lib/inbound.ts      STOP / HELP / START / JOIN / Y handling
src/lib/subscribers.ts  double opt-in and the consent log
src/lib/campaigns.ts    campaigns and segments (segments.ts)
src/lib/flows.ts        welcome and abandoned cart
src/lib/shopify.ts      OAuth and webhooks
src/lib/sms/            Twilio and dry run providers
src/lib/media/          Wireflow image provider
src/lib/ai/             Anthropic copy suggestions
src/db/                 Drizzle schema and SQLite setup
scripts/                seed, demo, tick
```

## What is not done yet

- Back in stock and post-purchase flows.
- Click tracking with short links, and revenue attribution beyond "order from a subscriber's phone".
- Postgres support (the schema is plain Drizzle, so it is a small port).
- Twilio delivery status callbacks.
- One-click deploy buttons.
- Shopify GDPR webhooks (`customers/data_request`, `customers/redact`, `shop/redact`), which Shopify requires before an app can be listed publicly.

Pull requests welcome.

## License

MIT. See [LICENSE](LICENSE).
