import Link from "next/link";
import { getDb, schema } from "@/db";
import { tickAction } from "./actions";
import { ATTRIBUTION_DAYS, campaignRows, complianceStats, dashboard, flowStats } from "@/lib/analytics";
import { FLOW_META, FLOW_ORDER } from "@/lib/flow-meta";
import { config } from "@/lib/config";
import { RevenueChart } from "@/components/RevenueChart";
import { Delta, Icon, Kpi, Sparkline, Tag, fmtAgo, fmtDate, fmtMoney, fmtNum, fmtHour, fmtPct, sourceLabel } from "@/components/ui";

export default function Overview() {
  const d = dashboard();
  const allCamps = campaignRows(40, d.orders);
  const camps = allCamps.filter((c) => c.status !== "draft").slice(0, 6);
  const flows = flowStats(d.orders);
  const flowRows = getDb().select().from(schema.flows).all();
  const comp = complianceStats();
  const k = d.kpis;
  const markers = allCamps
    .filter((c) => c.sentAt)
    .map((c) => ({ day: c.sentAt!.slice(0, 10), name: c.name }));

  const flowRev = d.revenueSeries.slice(-30).reduce((s, x) => s + x.flows, 0);
  const campRev = d.revenueSeries.slice(-30).reduce((s, x) => s + x.campaigns, 0);
  const sourcesBy = [
    ...FLOW_ORDER.map((key) => ({ key, name: FLOW_META[key].title, icon: FLOW_META[key].icon, value: flows[key]?.revenue30 ?? 0, on: !!flowRows.find((f) => f.key === key)?.enabled, flow: true })),
    { key: "campaigns", name: "Campaigns", icon: "send", value: campRev, on: true, flow: false },
  ].sort((a, b) => b.value - a.value);
  const maxSrc = Math.max(...sourcesBy.map((s) => s.value), 1);
  const srcTotal = d.sources.reduce((s, r) => s + r.n, 0);
  const growthStart = d.growth[0];
  const upcoming = camps.find((c) => c.status === "scheduled");

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Overview</h1>
          <p>Last 30 days compared with the 30 before. Revenue counts orders placed within {ATTRIBUTION_DAYS} days of a text.</p>
        </div>
        <div className="actions">
          <form action={tickAction}>
            <button className="ghost" title="Sends due campaigns, flow messages and anything waiting out quiet hours. In production, cron calls POST /api/cron/tick every minute.">
              <Icon name="clock" size={15} />
              Run scheduler
            </button>
          </form>
          <Link href="/campaigns/new" className="btn primary">
            <Icon name="plus" size={15} stroke={2.2} />
            New campaign
            <span className="kbd">C</span>
          </Link>
        </div>
      </div>

      <div className="grid-4">
        <Kpi id="kpi-1" label="SMS revenue" icon="dollar" value={fmtMoney(k.revenue.value)} delta={<Delta value={k.revenue.delta} />} foot="vs previous 30 days" spark={k.revenue.spark} />
        <Kpi id="kpi-2" label="Subscribers" icon="users" value={fmtNum(k.subscribers.value)} delta={<span className="delta good">+{fmtNum(k.subscribers.net)}</span>} foot="net new in 30 days" spark={k.subscribers.spark} />
        <Kpi id="kpi-3" label="Click rate" icon="cursor" value={fmtPct(k.ctr.value)} delta={<Delta value={k.ctr.delta} pts />} foot={`${fmtNum(d.sent30)} texts sent`} spark={k.ctr.spark} color="var(--info)" />
        <Kpi id="kpi-4" label="Opt-out rate" icon="hand" value={fmtPct(k.optOut.value, 2)} delta={<Delta value={k.optOut.delta} invert pts />} foot="STOP replies per text" spark={k.optOut.spark} color="var(--sand)" />
      </div>
      <div className="vgap" />

      <div className="grid-main">
        <div className="card" id="revenue-chart">
          <div className="card-h">
            <h2>Revenue from SMS</h2>
            <span className="sub">90 days, by day</span>
            <div className="right legend">
              <span><i style={{ background: "var(--sand)" }} />Campaigns</span>
              <span><i style={{ background: "var(--accent)" }} />Flows</span>
              <span className="num" style={{ color: "var(--text)", fontSize: 13 }}>{fmtMoney(d.revenue90)}</span>
            </div>
          </div>
          <div className="card-b">
            <RevenueChart data={d.revenueSeries} markers={markers} />
          </div>
        </div>
        <div className="card">
          <div className="card-h">
            <h2>Where it came from</h2>
            <span className="sub">30 days</span>
            <div className="right">
              <Link href="/flows" className="btn sm ghost">
                Flows <Icon name="right" size={12} />
              </Link>
            </div>
          </div>
          <div className="card-b src-list">
            {sourcesBy.map((s) => (
              <div className="src-row" key={s.key}>
                <div className="top">
                  <Icon name={s.icon} size={14} />
                  <span>{s.name}</span>
                  {s.flow && !s.on && <Tag s="off">off</Tag>}
                  <span className="num">{fmtMoney(s.value)}</span>
                </div>
                <div className={`bar ${s.flow ? "" : "sand"}`}>
                  <i style={{ width: `${(s.value / maxSrc) * 100}%` }} />
                </div>
              </div>
            ))}
            <div className="note" style={{ marginTop: 4 }}>
              <Icon name="flow" size={14} />
              <span>
                Flows made <b className="num" style={{ color: "var(--text)" }}>{fmtPct(flowRev / Math.max(flowRev + campRev, 1), 0)}</b> of SMS revenue with no one pressing send.
              </span>
            </div>
          </div>
        </div>
      </div>
      <div className="vgap" />

      <div className="grid-main">
        <div className="card">
          <div className="card-h">
            <h2>Campaigns</h2>
            {upcoming && (
              <span className="sub">
                Next: <b style={{ color: "var(--text-2)" }}>{upcoming.name}</b> {fmtAgo(upcoming.scheduledAt)}
              </span>
            )}
            <div className="right">
              <Link href="/campaigns" className="btn sm ghost">
                All campaigns <Icon name="right" size={12} />
              </Link>
            </div>
          </div>
          <div className="table-wrap" style={{ marginTop: 8 }}>
            <table className="t">
              <thead>
                <tr>
                  <th>Campaign</th>
                  <th>Status</th>
                  <th className="r">Sent</th>
                  <th className="r">Clicks</th>
                  <th className="r hide-m">Opt-outs</th>
                  <th className="r">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {camps.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <Link href={`/campaigns/${c.id}`} style={{ fontWeight: 550 }}>{c.name}</Link>
                      <div className="xs dim">{c.sentAt ? fmtDate(c.sentAt, true) : c.scheduledAt ? `Scheduled ${fmtDate(c.scheduledAt, true)}` : `Draft, edited ${fmtAgo(c.createdAt)}`}</div>
                    </td>
                    <td><Tag s={c.status} /></td>
                    <td className="r num">{c.sent ? fmtNum(c.sent) : <span className="dim">-</span>}</td>
                    <td className="r num">{c.sent ? <>{fmtNum(c.clicks)} <span className="dim">{fmtPct(c.clicks / c.sent)}</span></> : <span className="dim">-</span>}</td>
                    <td className="r num hide-m">{c.sent ? c.optOuts : <span className="dim">-</span>}</td>
                    <td className="r num" style={{ color: c.revenue ? "var(--text)" : undefined }}>{c.sent ? fmtMoney(c.revenue) : <span className="dim">-</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card">
          <div className="card-h">
            <h2>Subscriber growth</h2>
            <span className="sub">90 days</span>
          </div>
          <div className="card-b" style={{ display: "grid", gap: 16 }}>
            <div className="row" style={{ alignItems: "flex-end", gap: 14 }}>
              <div>
                <div className="kpi-value" style={{ fontSize: 26 }}>{fmtNum(d.growth[d.growth.length - 1])}</div>
                <div className="small muted">
                  <span className="up num">+{fmtNum(d.joined30)}</span> joined, <span className="down num">{fmtNum(d.left30)}</span> left in 30 days
                </div>
              </div>
              <div style={{ marginLeft: "auto" }} className="small muted">
                from {fmtNum(growthStart)}
              </div>
            </div>
            <Sparkline data={d.growth} width={440} height={86} stretch />
            <div className="src-list" style={{ gap: 11 }}>
              {d.sources.map((s) => (
                <div className="src-row" key={s.source} style={{ gap: 5 }}>
                  <div className="top small">
                    <span className="muted">{sourceLabel(s.source)}</span>
                    <span className="num">{fmtNum(s.n)} <span className="dim">{fmtPct(s.n / srcTotal, 0)}</span></span>
                  </div>
                  <div className="bar" style={{ height: 4 }}><i style={{ width: `${(s.n / d.sources[0].n) * 100}%`, opacity: 0.8 }} /></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="vgap" />

      <div className="card">
        <div className="card-h">
          <h2>
            <Icon name="shield" size={15} />
            Compliance, last 30 days
          </h2>
          <span className="sub">Checked on every message at the moment it sends, not when it was queued.</span>
          <div className="right">
            <Link href="/consent" className="btn sm ghost">Consent log <Icon name="right" size={12} /></Link>
          </div>
        </div>
        <div className="vitals" style={{ marginTop: 12, borderTop: "1px solid var(--line)" }}>
          <div className="vital"><span className="v">{fmtNum(comp.stops)}</span><span className="l"><Icon name="hand" size={13} />STOP replies honored</span></div>
          <div className="vital"><span className="v">{fmtNum(comp.helps)}</span><span className="l"><Icon name="info" size={13} />HELP replies answered</span></div>
          <div className="vital"><span className="v">{fmtNum(comp.quiet)}</span><span className="l"><Icon name="moon" size={13} />Held for quiet hours ({fmtHour(config.quietStart)} to {fmtHour(config.quietEnd)})</span></div>
          <div className="vital"><span className="v">{fmtNum(comp.capped)}</span><span className="l"><Icon name="filter" size={13} />Skipped by frequency cap</span></div>
          <div className="vital"><span className="v">{fmtNum(comp.consent)}</span><span className="l"><Icon name="lock" size={13} />Consent records, append only</span></div>
        </div>
      </div>
    </>
  );
}
