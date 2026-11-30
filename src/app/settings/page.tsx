import { getDb, schema } from "@/db";
import { config } from "@/lib/config";
import { BRAND, WIREFLOW_SIGNUP_URL } from "@/lib/brand";
import { COPY, consentText, keywordConsentText } from "@/lib/flow-defaults";
import { joinKeywords } from "@/lib/inbound";
import { WEBHOOK_TOPICS } from "@/lib/shopify";
import { connectShopAction } from "../actions";
import { Icon, Tag, fmtDate, fmtHour } from "@/components/ui";

const Has = ({ on, label }: { on: unknown; label?: string }) => (on ? <Tag s="on">{label ?? "Set"}</Tag> : <Tag s="off">Not set</Tag>);

export default function Settings() {
  const shops = getDb().select().from(schema.shops).all();
  const app = config.appUrl;
  const dry = config.smsProvider === "dryrun";
  const hasTwilio = !!(config.twilio.accountSid && config.twilio.authToken);
  const snippet = `<script src="${app}/embed.js" data-title="Get 10% off your first order" async></script>`;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Settings</h1>
          <p>Everything here comes from environment variables on your own server. Nothing is stored with a vendor.</p>
        </div>
      </div>

      <div className="settings-grid">
        <div className="stack" style={{ gap: 14 }}>
          <div className="card" id="twilio-card">
            <div className="card-h">
              <div className="conn">
                <span className="conn-logo"><Icon name="chat" size={20} /></span>
                <div>
                  <h2>Twilio</h2>
                  <span className="sub">Your account, your number, your rates</span>
                </div>
              </div>
              <div className="right">
                {dry ? (
                  <span className="pill dry"><i className="dot warn pulse" style={{ color: "var(--warn)" }} />Dry run</span>
                ) : (
                  <span className="pill live"><i className="dot pulse" style={{ color: "var(--accent)" }} />Live</span>
                )}
              </div>
            </div>
            <div className="card-b stack">
              {dry && (
                <div className="note warn">
                  <Icon name="info" size={15} />
                  <span>
                    <b>Nothing is being sent.</b> {hasTwilio ? "SMS_PROVIDER is set to dryrun." : "No Twilio keys are set."} Every text is written to the Messages page and the server log instead, so you can try every flow safely. Add keys and restart to go live.
                  </span>
                </div>
              )}
              <div className="list-kv">
                <div>TWILIO_ACCOUNT_SID</div>
                <div><Has on={config.twilio.accountSid} /></div>
                <div>TWILIO_AUTH_TOKEN</div>
                <div><Has on={config.twilio.authToken} /></div>
                <div>Sender</div>
                <div>{config.twilio.messagingServiceSid || config.twilio.from ? <span className="mono">{config.twilio.messagingServiceSid || config.twilio.from}</span> : <Tag s="off">Not set</Tag>}</div>
                <div>Send rate</div>
                <div><span className="num">{config.sendRatePerSecond}</span> per second <span className="dim small">(10DLC long code pace)</span></div>
              </div>
              <label className="field">
                Incoming messages webhook
                <pre className="snip">POST {app}/api/twilio/inbound</pre>
              </label>
              <span className="xs dim">Requests are checked against X-Twilio-Signature. If Twilio Advanced Opt-Out is on, {BRAND.name} still records the opt-out and keeps its own suppression list.</span>
            </div>
          </div>

          <div className="card" id="shopify-card">
            <div className="card-h">
              <div className="conn">
                <span className="conn-logo"><Icon name="store" size={20} /></span>
                <div>
                  <h2>Shopify</h2>
                  <span className="sub">Orders, checkouts and customers</span>
                </div>
              </div>
              <div className="right">{shops.length ? <Tag s="on">Connected</Tag> : <Tag s="off">Not connected</Tag>}</div>
            </div>
            <div className="card-b stack">
              {shops.map((s) => (
                <div key={s.domain} className="note ok">
                  <Icon name="check" size={15} />
                  <span>
                    <b className="mono">{s.domain}</b>
                    <br />
                    {s.accessToken ? "Installed with OAuth" : "Custom app, webhooks verified with SHOPIFY_API_SECRET"} since {fmtDate(s.installedAt)}
                  </span>
                </div>
              ))}
              <div className="row" style={{ gap: 6 }}>
                <span className="xs dim" style={{ marginRight: 4 }}>Webhooks</span>
                {WEBHOOK_TOPICS.map((t) => (
                  <span key={t} className="code">{t}</span>
                ))}
              </div>
              <form action={config.shopify.apiKey ? "/api/shopify/install" : connectShopAction} method={config.shopify.apiKey ? "get" : undefined} className="row" style={{ flexWrap: "nowrap" }}>
                <input name="shop" placeholder="your-store.myshopify.com" required aria-label="Shop domain" />
                <button>{config.shopify.apiKey ? "Install app" : "Connect shop"}</button>
              </form>
              {!config.shopify.apiKey && (
                <span className="xs dim">
                  No SHOPIFY_API_KEY, so this uses a custom app: add webhooks for the topics above pointing to <span className="mono">{app}/api/shopify/webhooks</span> and put the secret in SHOPIFY_API_SECRET.
                </span>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-h">
              <div className="conn">
                <span className="conn-logo"><Icon name="code" size={20} /></span>
                <div>
                  <h2>Signup form</h2>
                  <span className="sub">One script tag in your theme</span>
                </div>
              </div>
            </div>
            <div className="card-b stack">
              <pre className="snip">{snippet}</pre>
              <span className="xs dim">
                Posts to {app}/api/subscribe with the consent text and starts double opt-in. Hosted version: <a className="link" href="/join">{app}/join</a>
              </span>
            </div>
          </div>
        </div>

        <div className="stack" style={{ gap: 14 }}>
          <div className="card" id="compliance-card">
            <div className="card-h">
              <div className="conn">
                <span className="conn-logo" style={{ color: "var(--accent)" }}><Icon name="shield" size={20} /></span>
                <div>
                  <h2>Compliance</h2>
                  <span className="sub">The exact words people see. Stored with every consent record.</span>
                </div>
              </div>
            </div>
            <div className="card-b stack">
              <label className="field">
                Signup form consent text
                <div className="quote" style={{ marginTop: 0 }}>{consentText()}</div>
              </label>
              <label className="field">
                Keyword join consent text
                <div className="quote" style={{ marginTop: 0 }}>{keywordConsentText()}</div>
              </label>
              <div className="rules">
                {[
                  ["Confirm prompt", COPY.confirmPrompt()],
                  ["STOP reply", COPY.stopReply()],
                  ["HELP reply", COPY.helpReply()],
                  ["START reply", COPY.rejoinReply()],
                ].map(([l, t]) => (
                  <div className="rule" key={l} style={{ gridTemplateColumns: "120px minmax(0, 1fr)" }}>
                    <span className="small muted">{l}</span>
                    <span className="reply">{t}</span>
                  </div>
                ))}
              </div>
              <div className="list-kv">
                <div>Store name</div>
                <div>{config.storeName}</div>
                <div>Quiet hours</div>
                <div>{fmtHour(config.quietStart)} to {fmtHour(config.quietEnd)}, each subscriber&apos;s timezone</div>
                <div>Frequency cap</div>
                <div>{config.freqCapCount} marketing texts per {config.freqCapDays} days</div>
                <div>Join keywords</div>
                <div className="row" style={{ gap: 6 }}>{joinKeywords().map((k) => <span key={k} className="code">{k}</span>)}</div>
                <div>Opt-out footer</div>
                <div>&quot;{COPY.optOutFooter}&quot; when a text does not mention STOP</div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-h">
              <div className="conn">
                <span className="conn-logo"><Icon name="server" size={20} /></span>
                <div>
                  <h2>Data and access</h2>
                  <span className="sub">Self-hosted. One SQLite file you can copy, back up or query.</span>
                </div>
              </div>
            </div>
            <div className="card-b">
              <div className="list-kv">
                <div>Database</div>
                <div className="mono">{config.dbPath}</div>
                <div>Admin password</div>
                <div><Has on={config.adminPassword} label="Basic auth on" /></div>
                <div>AI copy</div>
                <div className="row" style={{ gap: 8 }}><Has on={config.anthropicKey} /> <span className="xs dim">{config.anthropicModel}</span></div>
                <div>MMS images</div>
                <div className="row" style={{ gap: 8 }}>
                  <Has on={config.wireflowKey} />
                  {!config.wireflowKey && <a className="link small" href={WIREFLOW_SIGNUP_URL} target="_blank" rel="noreferrer">Get a free Wireflow key</a>}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
