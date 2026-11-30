import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { config } from "@/lib/config";
import { Avatar, Icon, Tag, fmtDate, fmtMoney, fmtNum, fmtPhone, sourceLabel } from "@/components/ui";

const EVENT: Record<string, { title: string; icon: string; tone: string }> = {
  requested: { title: "Asked to join", icon: "send", tone: "warn" },
  confirmed: { title: "Confirmed opt-in", icon: "check", tone: "ok" },
  opt_out: { title: "Opted out", icon: "hand", tone: "bad" },
  opt_in_again: { title: "Opted back in", icon: "reply", tone: "ok" },
  help: { title: "Asked for help", icon: "info", tone: "info" },
};

const utc = (iso: string) => new Date(iso).toISOString().replace("T", " ").replace(/\.\d+Z$/, " UTC");

export default async function SubscriberDetail({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const db = getDb();
  const s = db.select().from(schema.subscribers).where(eq(schema.subscribers.id, id)).get();
  if (!s) notFound();
  const events = db.select().from(schema.consentEvents).where(eq(schema.consentEvents.subscriberId, id)).orderBy(asc(schema.consentEvents.createdAt), asc(schema.consentEvents.id)).all();
  const msgs = db.select().from(schema.messages).where(eq(schema.messages.subscriberId, id)).orderBy(desc(schema.messages.createdAt), desc(schema.messages.id)).limit(7).all().reverse();
  const orders = db.select().from(schema.orders).where(eq(schema.orders.subscriberId, id)).orderBy(desc(schema.orders.createdAt)).all();
  const supp = db.select().from(schema.suppressions).where(eq(schema.suppressions.phone, s.phone)).get();
  const sentCount = (db.$client.prepare("select count(*) n from messages where subscriber_id = ? and kind = 'marketing' and status = 'sent'").get(id) as { n: number }).n;
  const ltv = orders.reduce((a, o) => a + (o.total ?? 0), 0);

  return (
    <>
      <div className="page-head">
        <div className="who" style={{ gap: 16 }}>
          <span style={{ transform: "scale(1.7)", transformOrigin: "left center", marginRight: 22 }}>
            <Avatar name={s.firstName ?? "?"} seed={s.id} />
          </span>
          <div>
            <h1 className="row" style={{ gap: 12 }}>
              {s.firstName || "Unknown"} <Tag s={s.status} />
            </h1>
            <p className="mono">{fmtPhone(s.phone)}{s.email ? `  ·  ${s.email}` : ""}</p>
          </div>
        </div>
        <div className="actions">
          <div className="card row" style={{ gap: 0, padding: 0 }}>
            {[
              ["Joined via", sourceLabel(s.source)],
              ["Timezone", (s.timezone ?? config.defaultTimezone).replace("_", " ")],
              ["Texts received", fmtNum(sentCount)],
              ["Orders", `${orders.length}, ${fmtMoney(ltv)}`],
            ].map(([l, v], i) => (
              <div key={l} className="stat-s" style={{ padding: "10px 18px", borderLeft: i ? "1px solid var(--line)" : 0 }}>
                <div className="v" style={{ fontSize: 13.5, fontFamily: l === "Texts received" || l === "Orders" ? undefined : "var(--sans)" }}>{v}</div>
                <div className="l">{l}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid-main" style={{ alignItems: "start" }}>
        <div className="card" id="consent-record">
          <div className="card-h">
            <h2><Icon name="shield" size={15} />Consent record</h2>
            <span className="sub">Append only. Rows are never edited or deleted.</span>
            <div className="right">
              {supp ? <Tag s="opt_out">Suppressed since {fmtDate(supp.createdAt)}</Tag> : s.status === "subscribed" ? <Tag s="subscribed">OK to text</Tag> : <Tag s="pending">Not texting yet</Tag>}
            </div>
          </div>
          <div className="card-b timeline" style={{ paddingTop: 22 }}>
            {events.map((e, i) => {
              const m = EVENT[e.type] ?? { title: e.type, icon: "info", tone: "" };
              return (
                <div className="tl" key={e.id}>
                  <div className="tl-rail">
                    <div className={`tl-dot ${m.tone}`}><Icon name={m.icon} size={14} stroke={2} /></div>
                    {i < events.length - 1 && <div className="tl-line" />}
                  </div>
                  <div className="tl-body">
                    <div className="tl-head">
                      <b>{m.title}</b>
                      <Tag s={e.type}>{e.type.replace(/_/g, " ")}</Tag>
                      <span className="num small muted" style={{ marginLeft: "auto" }}>{utc(e.createdAt)}</span>
                    </div>
                    {e.type === "requested" ? (
                      <>
                        <div className="quote">{e.consentText}</div>
                        <dl className="kv">
                          <dt>Source</dt>
                          <dd>{e.source} <span className="dim">({sourceLabel(e.source)})</span></dd>
                          {e.ip && (
                            <>
                              <dt>IP address</dt>
                              <dd>{e.ip}</dd>
                            </>
                          )}
                          {e.userAgent && (
                            <>
                              <dt>User agent</dt>
                              <dd>{e.userAgent}</dd>
                            </>
                          )}
                          <dt>Next step</dt>
                          <dd style={{ fontFamily: "var(--sans)" }}>Confirmation text sent. Nothing marketing until they reply Y.</dd>
                        </dl>
                      </>
                    ) : (
                      <div className="small muted" style={{ marginTop: 4 }}>
                        {e.consentText} <span className="dim">via {sourceLabel(e.source)}</span>
                        {e.type === "opt_out" && <div style={{ marginTop: 4 }}>Added to the suppression list. Queued texts to this number are skipped at send time.</div>}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="stack" style={{ gap: 14 }}>
          <div className="card">
            <div className="card-h">
              <h3><Icon name="chat" size={15} />Conversation</h3>
              <span className="sub">Latest {msgs.length}</span>
            </div>
            <div className="card-b convo">
              {msgs.map((m) => (
                <div key={m.id} className={`cm ${m.direction === "in" ? "in" : ""}`}>
                  {m.body}
                  <span className="when">
                    {fmtDate(m.sentAt || m.createdAt, true)}
                    {m.direction === "out" && <Tag s={m.kind === "transactional" ? "info" : m.status}>{m.kind === "transactional" ? "auto reply" : m.status}</Tag>}
                  </span>
                </div>
              ))}
            </div>
          </div>
          {orders.length > 0 && (
            <div className="card">
              <div className="card-h">
                <h3><Icon name="store" size={15} />Orders</h3>
              </div>
              <table className="t" style={{ marginTop: 6 }}>
                <tbody>
                  {orders.slice(0, 5).map((o) => (
                    <tr key={o.id}>
                      <td className="num small">#{o.id}</td>
                      <td className="small muted">{fmtDate(o.createdAt)}</td>
                      <td className="r num">{fmtMoney(o.total ?? 0, true)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Link href="/subscribers" className="small muted row" style={{ gap: 4 }}><Icon name="left" size={13} /> All subscribers</Link>
        </div>
      </div>
    </>
  );
}
