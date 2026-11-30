import Link from "next/link";
import { getDb } from "@/db";
import type { Subscriber } from "@/db/schema";
import { addSubscriberAction, simulateInboundAction } from "../actions";
import { COPY, consentText } from "@/lib/flow-defaults";
import { HELP_WORDS, START_WORDS, STOP_WORDS, joinKeywords } from "@/lib/inbound";
import { config } from "@/lib/config";
import { Avatar, Icon, Tag, fmtAgo, fmtDate, fmtHour, fmtNum, fmtPhone, sourceLabel } from "@/components/ui";

const PAGE = 14;
const STATUSES = ["all", "subscribed", "pending", "unsubscribed"] as const;

export default async function Subscribers({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const status = STATUSES.includes(sp.status as never) ? sp.status! : "all";
  const page = Math.max(1, Number(sp.page) || 1);
  const sql = getDb().$client;

  const where: string[] = [];
  const args: unknown[] = [];
  if (status !== "all") {
    where.push("status = ?");
    args.push(status);
  }
  if (q) {
    where.push("(phone like ? or lower(first_name) like ? or lower(email) like ?)");
    const digits = q.replace(/\D/g, "");
    args.push(`%${digits || q}%`, `%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`);
  }
  const w = where.length ? `where ${where.join(" and ")}` : "";
  const total = (sql.prepare(`select count(*) n from subscribers ${w}`).get(...args) as { n: number }).n;
  const rows = sql
    .prepare(
      `select id, phone, email, first_name firstName, timezone, status, source, last_order_at lastOrderAt, created_at createdAt, confirmed_at confirmedAt, unsubscribed_at unsubscribedAt,
        (select count(*) from orders o where o.subscriber_id = s.id) orders
       from subscribers s ${w} order by coalesce(unsubscribed_at, confirmed_at, created_at) desc limit ? offset ?`,
    )
    .all(...args, PAGE, (page - 1) * PAGE) as (Subscriber & { orders: number })[];
  const counts = Object.fromEntries(
    (sql.prepare("select status, count(*) n from subscribers group by status").all() as { status: string; n: number }[]).map((r) => [r.status, r.n]),
  );
  counts.all = Object.values(counts).reduce((a: number, b) => a + (b as number), 0);
  const suppressed = (sql.prepare("select count(*) n from suppressions").get() as { n: number }).n;
  const href = (o: Record<string, string | number>) => {
    const u = new URLSearchParams({ ...(q ? { q } : {}), ...(status !== "all" ? { status } : {}), ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(v)])) });
    for (const [k, v] of [...u.entries()]) if (v === "all" || v === "1" && k === "page") u.delete(k);
    const s = u.toString();
    return `/subscribers${s ? `?${s}` : ""}`;
  };
  const pages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Subscribers</h1>
          <p>Every number here confirmed by replying Y. Each row links to its full consent record.</p>
        </div>
        <div className="actions">
          <span className="pill"><Icon name="lock" size={13} /><span className="num">{fmtNum(suppressed)}</span> on suppression list</span>
          <a className="btn" href="/consent">
            <Icon name="shield" size={14} />
            Consent log
          </a>
        </div>
      </div>

      <div className="grid-main" style={{ gridTemplateColumns: "minmax(0, 1fr) 400px", alignItems: "start" }}>
        <div className="card">
          <div className="tabs">
            {STATUSES.map((s) => (
              <Link key={s} href={href({ status: s, page: 1 })} className={status === s ? "sel" : ""}>
                <span style={{ textTransform: "capitalize" }}>{s}</span>
                <span className="num">{fmtNum(counts[s] ?? 0)}</span>
              </Link>
            ))}
            <form className="tools" action="/subscribers">
              {status !== "all" && <input type="hidden" name="status" value={status} />}
              <div className="search" style={{ width: 240, height: 32 }}>
                <Icon name="search" size={13} />
                <input name="q" defaultValue={q} placeholder="Name, phone or email" />
              </div>
            </form>
          </div>
          <div className="table-wrap">
            <table className="t" id="subscribers-table">
              <thead>
                <tr>
                  <th>Subscriber</th>
                  <th>Status</th>
                  <th>Consent source</th>
                  <th>Consented</th>
                  <th className="hide-m">Timezone</th>
                  <th className="r">Orders</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link href={`/subscribers/${s.id}`} className="who">
                        <Avatar name={s.firstName ?? "?"} seed={s.id} />
                        <span style={{ minWidth: 0 }}>
                          <b>{s.firstName}</b>
                          <span className="ph">{fmtPhone(s.phone)}</span>
                        </span>
                      </Link>
                    </td>
                    <td>
                      <Tag s={s.status} />
                      {s.status === "unsubscribed" && <div className="xs dim" style={{ marginTop: 3 }}>Replied STOP {fmtAgo(s.unsubscribedAt)}</div>}
                    </td>
                    <td className="small">{sourceLabel(s.source)}</td>
                    <td className="small">
                      {s.confirmedAt ? (
                        <>
                          <span className="num">{fmtDate(s.confirmedAt, true)}</span>
                          <div className="xs dim">Replied Y, {Math.max(1, Math.round((new Date(s.confirmedAt).getTime() - new Date(s.createdAt).getTime()) / 1000))}s after the prompt</div>
                        </>
                      ) : (
                        <span className="muted">Waiting for Y since {fmtAgo(s.createdAt)}</span>
                      )}
                    </td>
                    <td className="small muted hide-m">{(s.timezone ?? config.defaultTimezone).replace("America/", "").replace("_", " ")}</td>
                    <td className="r num">{s.orders || <span className="dim">0</span>}</td>
                    <td className="r">
                      <Link href={`/subscribers/${s.id}`} className="dim"><Icon name="right" size={14} /></Link>
                    </td>
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td colSpan={7} className="muted" style={{ padding: 28, textAlign: "center" }}>No subscribers match.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="pager">
            <span>
              <span className="num">{fmtNum(total ? (page - 1) * PAGE + 1 : 0)}</span> to <span className="num">{fmtNum(Math.min(page * PAGE, total))}</span> of <span className="num">{fmtNum(total)}</span>
            </span>
            <span style={{ marginLeft: "auto" }} />
            {page > 1 && <Link className="btn sm" href={href({ page: page - 1 })}><Icon name="left" size={12} />Prev</Link>}
            {page < pages && <Link className="btn sm" href={href({ page: page + 1 })}>Next<Icon name="right" size={12} /></Link>}
          </div>
        </div>

        <div className="stack" style={{ gap: 14 }}>
          <div className="card" id="reply-rules">
            <div className="card-h">
              <h3><Icon name="reply" size={15} />Keyword replies</h3>
              <span className="sub">Automatic, always on</span>
            </div>
            <div className="card-b rules">
              <Rule words={STOP_WORDS.slice(0, 4)} more={STOP_WORDS.length - 4} label="Opt out and suppress" reply={COPY.stopReply()} tone="opt_out" />
              <Rule words={HELP_WORDS} label="Help reply" reply={COPY.helpReply()} tone="help" />
              <Rule words={START_WORDS} label="Opt back in" reply={COPY.rejoinReply()} tone="subscribed" />
              <Rule words={joinKeywords()} label="Start double opt-in" reply={COPY.confirmPrompt()} tone="pending" />
              <div className="note">
                <Icon name="moon" size={14} />
                <span>Quiet hours {fmtHour(config.quietStart)} to {fmtHour(config.quietEnd)} in each subscriber&apos;s timezone. Replies to STOP and HELP go out right away, any hour.</span>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-h">
              <h3><Icon name="chat" size={15} />Simulate an inbound text</h3>
            </div>
            <form action={simulateInboundAction} className="card-b stack">
              <div className="row" style={{ flexWrap: "nowrap" }}>
                <input name="from" placeholder="+1 555 555 0199" required style={{ flex: 1.3 }} aria-label="From" />
                <input name="body" placeholder="STOP" required style={{ flex: 1 }} aria-label="Text" />
                <button>Receive</button>
              </div>
              <span className="xs dim">Runs the same code as the Twilio webhook. Try {joinKeywords()[0]} from a new number, then Y, then STOP.</span>
            </form>
          </div>

          <div className="card">
            <div className="card-h">
              <h3><Icon name="plus" size={15} />Add a subscriber</h3>
            </div>
            <form action={addSubscriberAction} className="card-b stack">
              <div className="row" style={{ flexWrap: "nowrap" }}>
                <input name="phone" placeholder="+1 555 555 0123" required aria-label="Phone" />
                <input name="firstName" placeholder="First name" aria-label="First name" />
              </div>
              <input name="timezone" placeholder="Timezone, for example America/New_York" aria-label="Timezone" />
              <span className="xs dim">They get a text asking them to reply Y. Nothing marketing goes out until they do. Recorded consent text: {consentText()}</span>
              <button style={{ justifySelf: "start" }}>Send opt-in request</button>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}

function Rule({ words, more = 0, label, reply, tone }: { words: string[]; more?: number; label: string; reply: string; tone: string }) {
  return (
    <div className="rule">
      <div className="kw">
        {words.map((w) => (
          <span key={w} className={`tag plain ${tone}`} style={{ fontFamily: "var(--mono)", fontSize: 11 }}>{w}</span>
        ))}
        {more > 0 && <span className="xs dim">+{more} more</span>}
      </div>
      <div className="reply">
        <small>{label}</small>
        {reply}
      </div>
    </div>
  );
}
