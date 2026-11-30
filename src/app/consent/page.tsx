import Link from "next/link";
import { getDb } from "@/db";
import { Icon, Tag, fmtNum, fmtPhone, sourceLabel } from "@/components/ui";

const TYPES = ["all", "requested", "confirmed", "opt_out", "help", "opt_in_again"] as const;
const LABEL: Record<string, string> = { all: "All", requested: "Requested", confirmed: "Confirmed", opt_out: "Opt-out", help: "Help", opt_in_again: "Rejoined" };

type Row = { id: number; subscriberId: number | null; phone: string; type: string; source: string; consentText: string | null; ip: string | null; userAgent: string | null; createdAt: string };

export default async function ConsentLog({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const type = (TYPES as readonly string[]).includes((await searchParams).type ?? "") ? (await searchParams).type! : "all";
  const sql = getDb().$client;
  const rows = sql
    .prepare(
      `select id, subscriber_id subscriberId, phone, type, source, consent_text consentText, ip, user_agent userAgent, created_at createdAt
       from consent_events ${type === "all" ? "" : "where type = ?"} order by created_at desc, id desc limit 200`,
    )
    .all(...(type === "all" ? [] : [type])) as Row[];
  const counts = Object.fromEntries((sql.prepare("select type, count(*) n from consent_events group by type").all() as { type: string; n: number }[]).map((r) => [r.type, r.n]));
  counts.all = Object.values(counts).reduce((a: number, b) => a + (b as number), 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Consent log</h1>
          <p>Append only. Every opt-in request, confirmation, opt-out and HELP, with the exact text the person agreed to.</p>
        </div>
        <div className="actions">
          <span className="pill" title="Export it any time">
            <Icon name="download" size={13} />
            <span className="mono xs">sqlite3 data/sms.db &quot;select * from consent_events&quot;</span>
          </span>
        </div>
      </div>
      <div className="card">
        <div className="tabs">
          {TYPES.map((t) => (
            <Link key={t} href={t === "all" ? "/consent" : `/consent?type=${t}`} className={type === t ? "sel" : ""}>
              {LABEL[t]}
              <span className="num">{fmtNum(counts[t] ?? 0)}</span>
            </Link>
          ))}
        </div>
        <div className="table-wrap">
          <table className="t">
            <thead>
              <tr>
                <th>When (UTC)</th>
                <th>Phone</th>
                <th>Event</th>
                <th>Source</th>
                <th>Consent text</th>
                <th className="hide-m">IP / device</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id}>
                  <td className="num small nowrap">{e.createdAt.replace("T", " ").slice(0, 19)}</td>
                  <td className="num small nowrap">
                    {e.subscriberId ? <Link href={`/subscribers/${e.subscriberId}`} className="link">{fmtPhone(e.phone)}</Link> : fmtPhone(e.phone)}
                  </td>
                  <td><Tag s={e.type}>{LABEL[e.type] ?? e.type}</Tag></td>
                  <td className="small nowrap">{sourceLabel(e.source)}</td>
                  <td className="small" style={{ color: "var(--text-2)", maxWidth: 560 }}>{e.consentText}</td>
                  <td className="small muted hide-m">
                    {e.ip && <div className="num">{e.ip}</div>}
                    {e.userAgent && <div className="xs dim" style={{ maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.userAgent}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
