"use client";

import { useState } from "react";

type Point = { day: string; flows: number; campaigns: number };
type Marker = { day: string; name: string };

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const label = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

// Stacked daily bars: flows at the base, campaigns on top. Plain divs, no chart library.
export function RevenueChart({ data, markers }: { data: Point[]; markers: Marker[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const totals = data.map((d) => d.flows + d.campaigns);
  const rawMax = Math.max(...totals, 1);
  const stepY = rawMax > 6000 ? 2000 : rawMax > 3000 ? 1000 : rawMax > 1200 ? 500 : rawMax > 500 ? 250 : 100;
  const max = Math.ceil((rawMax * 1.06) / stepY) * stepY;
  const ticks: number[] = [];
  for (let v = 0; v <= max; v += stepY) ticks.push(v);
  const n = data.length;
  const xIdx = data.map((_, i) => i).filter((i) => (n - 1 - i) % 14 === 0);
  const sent = new Map<string, string[]>();
  for (const m of markers) sent.set(m.day, [...(sent.get(m.day) ?? []), m.name]);
  const hp = hover != null ? data[hover] : null;
  const pctX = (i: number) => ((i + 0.5) / n) * 100;

  return (
    <div
      className="chart"
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setHover(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n))));
      }}
      onMouseLeave={() => setHover(null)}
    >
      {ticks.map((v) => (
        <div key={v} style={{ position: "absolute", left: 0, right: 0, top: `${100 - (v / max) * 100}%`, borderTop: `1px ${v ? "dashed" : "solid"} var(--line)` }}>
          <span className="ylab" style={{ top: 0 }}>{v >= 1000 ? `$${v / 1000}k` : `$${v}`}</span>
        </div>
      ))}
      {xIdx.map((i) => (
        <span key={i} className="xlab" style={{ left: `${pctX(i)}%` }}>
          {label(data[i].day)}
        </span>
      ))}
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "flex-end", gap: "3px" }}>
        {data.map((d, i) => {
          const dim = hover != null && hover !== i;
          return (
            <div key={d.day} style={{ flex: 1, height: `${(totals[i] / max) * 100}%`, display: "flex", flexDirection: "column", opacity: dim ? 0.45 : 1, transition: "opacity .12s", minHeight: 2 }}>
              <div style={{ flex: d.campaigns, background: "linear-gradient(#ead5a5, #c9ad72)", borderRadius: d.campaigns ? "3px 3px 0 0" : 0 }} />
              <div style={{ flex: d.flows, background: "linear-gradient(#7af0b3, #3fbf7f)", borderRadius: d.campaigns ? 0 : "3px 3px 0 0", minHeight: d.flows ? 2 : 0 }} />
            </div>
          );
        })}
      </div>
      {[...sent.keys()].map((day) => {
        const i = data.findIndex((d) => d.day === day);
        if (i < 0) return null;
        return <span key={day} className="marker" style={{ left: `${pctX(i)}%`, top: "100%", width: 5, height: 5, border: 0, background: "var(--sand)", marginTop: 7 }} />;
      })}
      {hp && hover != null && (
        <div className="tip" style={hover > n * 0.62 ? { right: `${100 - pctX(hover) + 1.2}%` } : { left: `${pctX(hover) + 1.2}%` }}>
          <b>{label(hp.day)}</b>
          {(sent.get(hp.day) ?? []).map((name) => (
            <span key={name} className="small" style={{ color: "var(--sand)" }}>Sent: {name}</span>
          ))}
          <div className="r"><span><i style={{ background: "var(--sand)" }} />Campaigns</span><span className="num">{money(hp.campaigns)}</span></div>
          <div className="r"><span><i style={{ background: "var(--accent)" }} />Flows</span><span className="num">{money(hp.flows)}</span></div>
          <div className="r" style={{ color: "var(--text)" }}><span>Total</span><span className="num">{money(hp.flows + hp.campaigns)}</span></div>
        </div>
      )}
    </div>
  );
}
