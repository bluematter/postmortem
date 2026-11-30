import Link from "next/link";
import { getDb, schema } from "@/db";
import { toggleFlowAction } from "../actions";
import { flowStats } from "@/lib/analytics";
import { FLOW_META, FLOW_ORDER, fmtDelay } from "@/lib/flow-meta";
import { Icon, Sparkline, Tag, fmtMoney, fmtNum, fmtPct } from "@/components/ui";

export default function Flows() {
  const rows = getDb().select().from(schema.flows).all();
  const stats = flowStats();
  const live = rows.filter((r) => r.enabled).length;
  const totalRev = Object.values(stats).reduce((s, f) => s + f.revenue30, 0);
  const totalSent = Object.values(stats).reduce((s, f) => s + f.sent30, 0);
  const pending = Object.values(stats).reduce((s, f) => s + f.pending, 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Flows</h1>
          <p>Texts that send themselves when something happens in your store. Every one passes the compliance gate.</p>
        </div>
        <div className="actions">
          <span className="pill"><i className="dot" />{live} of {FLOW_ORDER.length} running</span>
          <span className="pill"><span className="num">{fmtNum(totalSent)}</span> sent, 30d</span>
          <span className="pill"><span className="num" style={{ color: "var(--accent)" }}>{fmtMoney(totalRev)}</span> revenue, 30d</span>
          <span className="pill"><span className="num">{fmtNum(pending)}</span> waiting</span>
        </div>
      </div>

      <div className="flow-list">
        {FLOW_ORDER.map((key) => {
          const f = rows.find((r) => r.key === key);
          if (!f) return null;
          const m = FLOW_META[key];
          const s = stats[key];
          return (
            <div className="flow-row" key={key} id={`flow-row-${key}`}>
              <Link href={`/flows/${key}`} className={`flow-icon ${f.enabled ? "" : "off"}`}>
                <Icon name={m.icon} size={20} />
              </Link>
              <Link href={`/flows/${key}`} style={{ minWidth: 0 }}>
                <div className="flow-name">
                  {m.title}
                  {f.enabled ? <Tag s="on">Live</Tag> : m.wired ? <Tag s="off">Off</Tag> : <Tag s="warn">Needs storefront events</Tag>}
                </div>
                <div className="flow-desc">
                  {key === "winback"
                    ? `No order in ${fmtDelay(f.delayMinutes)}, one nudge per lapse`
                    : f.delayMinutes === 0
                      ? `${m.trigger}, sends right away`
                      : `${m.trigger}, then waits ${fmtDelay(f.delayMinutes)}`}
                </div>
              </Link>
              <div className="hide-m">{s && s.revenue30 > 0 ? <Sparkline data={s.spark} width={130} height={34} /> : <span className="xs dim">No sends yet</span>}</div>
              <div className="stat-s">
                <div className="v">{fmtNum(s?.sent30 ?? 0)}</div>
                <div className="l">Sent 30d</div>
              </div>
              <div className="stat-s hide-m">
                <div className="v">{s?.sent30 ? fmtPct(s.clicks30 / s.sent30) : "-"}</div>
                <div className="l">Click rate</div>
              </div>
              <div className="stat-s">
                <div className="v" style={{ color: s?.revenue30 ? "var(--accent)" : undefined }}>{fmtMoney(s?.revenue30 ?? 0)}</div>
                <div className="l">Revenue 30d</div>
              </div>
              <form action={toggleFlowAction}>
                <input type="hidden" name="key" value={key} />
                <button className={`switch ${f.enabled ? "on" : ""}`} disabled={!m.wired} title={m.wired ? (f.enabled ? "Turn off" : "Turn on") : m.source} aria-label={`Toggle ${m.title}`} />
              </form>
              <Link href={`/flows/${key}`} className="dim hide-m">
                <Icon name="right" size={16} />
              </Link>
            </div>
          );
        })}
      </div>

      <div className="vgap" />
      <div className="note">
        <Icon name="shield" size={15} />
        <span>
          Flow texts are marketing texts. Each one waits out quiet hours in the subscriber&apos;s timezone, respects the frequency cap and is dropped if the person replied STOP after it was queued.
        </span>
      </div>
    </>
  );
}
