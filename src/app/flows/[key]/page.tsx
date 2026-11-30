import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { FLOW_KEYS, type FlowKey } from "@/db/schema";
import { config } from "@/lib/config";
import { flowStats } from "@/lib/analytics";
import { FLOW_META } from "@/lib/flow-meta";
import { FlowEditor } from "@/components/FlowEditor";
import { Icon, Tag, fmtHour, fmtMoney, fmtNum, fmtPct } from "@/components/ui";
import { updateFlowAction } from "../../actions";

export default async function FlowDetail({ params }: { params: Promise<{ key: string }> }) {
  const key = (await params).key as FlowKey;
  if (!FLOW_KEYS.includes(key)) notFound();
  const f = getDb().select().from(schema.flows).where(eq(schema.flows.key, key)).get();
  if (!f) notFound();
  const m = FLOW_META[key];
  const s = flowStats()[key];

  return (
    <>
      <div className="page-head">
        <div>
          <Link href="/flows" className="small muted row" style={{ gap: 4, marginBottom: 6 }}>
            <Icon name="left" size={13} /> Flows
          </Link>
          <h1 className="row" style={{ gap: 12 }}>
            {m.title}
            {f.enabled ? <Tag s="on">Live</Tag> : m.wired ? <Tag s="off">Off</Tag> : <Tag s="warn">Needs storefront events</Tag>}
          </h1>
          <p>{m.summary}.</p>
        </div>
        <div className="actions">
          <div className="card row" style={{ gap: 0, padding: 0 }}>
            {[
              ["Sent 30d", fmtNum(s?.sent30 ?? 0)],
              ["Click rate", s?.sent30 ? fmtPct(s.clicks30 / s.sent30) : "-"],
              ["Orders", fmtNum(s?.orders30 ?? 0)],
              ["Revenue 30d", fmtMoney(s?.revenue30 ?? 0)],
              ["Waiting", fmtNum(s?.pending ?? 0)],
            ].map(([l, v], i) => (
              <div key={l} className="stat-s" style={{ padding: "10px 18px", borderLeft: i ? "1px solid var(--line)" : 0 }}>
                <div className="v" style={{ color: l === "Revenue 30d" ? "var(--accent)" : undefined }}>{v}</div>
                <div className="l">{l}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <FlowEditor
        action={updateFlowAction}
        flow={f}
        meta={m}
        store={config.storeName}
        quiet={`${fmtHour(config.quietStart)} to ${fmtHour(config.quietEnd)} local`}
        cap={`At most ${config.freqCapCount} texts per ${config.freqCapDays} days`}
      />
    </>
  );
}
