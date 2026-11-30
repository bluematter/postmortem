import Link from "next/link";
import { campaignRows } from "@/lib/analytics";
import { describeSegment, parseSegment } from "@/lib/segments";
import { Icon, Tag, fmtAgo, fmtDate, fmtMoney, fmtNum, fmtPct } from "@/components/ui";

export default function Campaigns() {
  const rows = campaignRows(200);
  const sent = rows.filter((r) => r.sent);
  const totals = sent.reduce((a, r) => ({ sent: a.sent + r.sent, clicks: a.clicks + r.clicks, revenue: a.revenue + r.revenue, opt: a.opt + r.optOuts }), { sent: 0, clicks: 0, revenue: 0, opt: 0 });

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Campaigns</h1>
          <p>One-off texts to a segment. Revenue counts orders within 5 days of the text.</p>
        </div>
        <div className="actions">
          <span className="pill"><span className="num">{fmtNum(totals.sent)}</span> texts</span>
          <span className="pill"><span className="num">{fmtPct(totals.clicks / Math.max(totals.sent, 1))}</span> click rate</span>
          <span className="pill"><span className="num" style={{ color: "var(--accent)" }}>{fmtMoney(totals.revenue)}</span> revenue</span>
          <Link className="btn primary" href="/campaigns/new">
            <Icon name="plus" size={15} stroke={2.2} />
            New campaign
            <span className="kbd">C</span>
          </Link>
        </div>
      </div>
      <div className="card">
        <div className="table-wrap">
          <table className="t">
            <thead>
              <tr>
                <th>Campaign</th>
                <th>Audience</th>
                <th>Status</th>
                <th className="r">Sent</th>
                <th className="r">Click rate</th>
                <th className="r">Orders</th>
                <th className="r">Opt-outs</th>
                <th className="r">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link href={`/campaigns/${c.id}`} style={{ fontWeight: 550 }}>{c.name}</Link>
                    <div className="xs dim">{c.sentAt ? fmtDate(c.sentAt, true) : c.scheduledAt ? `Sends ${fmtDate(c.scheduledAt, true)}, ${fmtAgo(c.scheduledAt)}` : `Draft, edited ${fmtAgo(c.createdAt)}`}</div>
                  </td>
                  <td className="small muted">{describeSegment(parseSegment(c.segment))}</td>
                  <td><Tag s={c.status} /></td>
                  <td className="r num">{c.sent ? fmtNum(c.sent) : <span className="dim">-</span>}</td>
                  <td className="r num">{c.sent ? fmtPct(c.clicks / c.sent) : <span className="dim">-</span>}</td>
                  <td className="r num">{c.sent ? fmtNum(c.orders) : <span className="dim">-</span>}</td>
                  <td className="r num">{c.sent ? <>{c.optOuts} <span className="dim">{fmtPct(c.optOuts / c.sent, 2)}</span></> : <span className="dim">-</span>}</td>
                  <td className="r num" style={{ color: c.revenue ? "var(--text)" : undefined }}>{c.sent ? fmtMoney(c.revenue) : <span className="dim">-</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
