import { getDb, schema } from "@/db";
import { config } from "@/lib/config";
import { BRAND, WIREFLOW_SIGNUP_URL } from "@/lib/brand";
import { joinKeywords } from "@/lib/inbound";
import { WEBHOOK_TOPICS } from "@/lib/shopify";
import { connectShopAction } from "../actions";

const yes = (v: unknown) => (v ? "set" : "not set");

export default function Settings() {
  const shops = getDb().select().from(schema.shops).all();
  const app = config.appUrl;
  const snippet = `<script src="${app}/embed.js" data-title="Get 10% off your first order" async></script>`;

  return (
    <>
      <h1>Settings</h1>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Status</h2>
        <table>
          <tbody>
            <tr><td>Store name in messages</td><td>{config.storeName} <span className="small muted">(STORE_NAME)</span></td></tr>
            <tr><td>SMS provider</td><td>{config.smsProvider}</td></tr>
            <tr><td>Twilio keys</td><td>{yes(config.twilio.accountSid && config.twilio.authToken)}, sender {config.twilio.messagingServiceSid || config.twilio.from || "not set"}</td></tr>
            <tr><td>Anthropic (AI copy)</td><td>{yes(config.anthropicKey)}, model {config.anthropicModel}</td></tr>
            <tr>
              <td>Wireflow (MMS images)</td>
              <td>
                {yes(config.wireflowKey)}
                {!config.wireflowKey && (
                  <>
                    {" "}
                    <a href={WIREFLOW_SIGNUP_URL} target="_blank" rel="noreferrer">Get a free Wireflow key</a>
                  </>
                )}
              </td>
            </tr>
            <tr><td>Quiet hours</td><td>{config.quietStart}:00 to {config.quietEnd}:00 in each recipient&apos;s timezone (default {config.defaultTimezone})</td></tr>
            <tr><td>Frequency cap</td><td>{config.freqCapCount} marketing messages per {config.freqCapDays} days per number</td></tr>
            <tr><td>Send rate</td><td>{config.sendRatePerSecond} per second</td></tr>
            <tr><td>Join keywords</td><td>{joinKeywords().join(", ")}</td></tr>
            <tr><td>Admin password</td><td>{yes(config.adminPassword)}</td></tr>
          </tbody>
        </table>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Twilio</h2>
        <p>In your Twilio number (or Messaging Service) settings, point incoming messages to:</p>
        <pre>POST {app}/api/twilio/inbound</pre>
        <p className="small muted">
          Requests are checked against X-Twilio-Signature using your auth token. If Twilio Advanced Opt-Out is on, Twilio
          also blocks STOP numbers on its side; {BRAND.name} still records the opt-out and keeps its own suppression list.
        </p>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Signup form embed</h2>
        <p>Paste this into your theme (for example in theme.liquid before the closing body tag):</p>
        <pre>{snippet}</pre>
        <p className="small muted">
          It renders a small form that posts to {app}/api/subscribe with the consent text and starts double opt-in.
          Hosted version: <a href="/join">{app}/join</a>
        </p>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Shopify</h2>
        {config.shopify.apiKey ? (
          <form action="/api/shopify/install" method="get" className="row">
            <label style={{ flex: 1 }}>
              Shop domain
              <input name="shop" placeholder="your-store.myshopify.com" required />
            </label>
            <button>Install app</button>
          </form>
        ) : (
          <>
            <p className="small muted">
              No SHOPIFY_API_KEY set. You can still use a custom app: create one in your Shopify admin, add webhooks for{" "}
              {WEBHOOK_TOPICS.join(", ")} pointing to <code>{app}/api/shopify/webhooks</code>, and put its secret in
              SHOPIFY_API_SECRET. Then register the shop here.
            </p>
            <form action={connectShopAction} className="row">
              <label style={{ flex: 1 }}>
                Shop domain
                <input name="shop" placeholder="your-store.myshopify.com" required />
              </label>
              <button>Register shop</button>
            </form>
          </>
        )}
        {shops.length > 0 && (
          <ul>
            {shops.map((s) => (
              <li key={s.domain}>
                {s.domain} <span className="small muted">{s.accessToken ? "OAuth installed" : "manual"}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
