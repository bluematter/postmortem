import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { config } from "@/lib/config";
import { describeSegment, parseSegment, resolveSegment } from "@/lib/segments";
import { campaignRows } from "@/lib/analytics";
import { campaignStats } from "@/lib/campaigns";
import { fillSample, withFooter } from "@/lib/sms-length";
import { sendCampaignNowAction } from "../../actions";
import { MessageTable } from "@/components/MessageTable";
import { PhonePreview } from "@/components/PhonePreview";
import { Icon, Tag, fmtAgo, fmtDate, fmtMoney, fmtNum, fmtPct } from "@/components/ui";

export default async function CampaignDetail({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const db = getDb();
  const c = db.select().from(schema.campaigns).where(eq(schema.campaigns.id, id)).get();
  if (!c) notFound();
  const segment = parseSegment(c.segment);
  const open = c.status === "draft" || c.status === "scheduled";
  const audience = open ? resolveSegment(segment).length : null;
  const row = campaignRows(500).find((r) => r.id === id);
  const breakdown = campaignStats(id);
  const msgs = db.select().from(schema.messages).where(eq(schema.messages.campaignId, id)).orderBy(desc(schema.messages.id)).limit(40).all();

  return (
    <>
      <div className="page-head">
        <div>
          <Link href="/campaigns" className="small muted row" style={{ gap: 4, marginBottom: 6 }}>
            <Icon name="left" size={13} /> Campaigns
          </Link>
          <h1 className="row" style={{ gap: 12 }}>
            {c.name} <Tag s={c.status} />
          </h1>
          <p>
            {describeSegment(segment)}
            {audience != null && `, ${fmtNum(audience)} subscribed now`}
            {c.sentAt && `. Sent ${fmtDate(c.sentAt, true)}`}
            {c.scheduledAt && !c.sentAt && `. Sends ${fmtDate(c.scheduledAt, true)} (${fmtAgo(c.scheduledAt)})`}
          </p>
        </div>
        <div className="actions">
          {open && (
            <form action={sendCampaignNowAction}>
              <input type="hidden" name="id" value={c.id} />
              <button className="primary">
                <Icon name="send" size={14} />
                Send now
              </button>
            </form>
          )}
        </div>
      </div>

      <div className="builder" style={{ gridTemplateColumns: "minmax(0, 1fr) 400px" }}>
        <div className="stack" style={{ gap: 14 }}>
          {row && row.sent > 0 && (
            <div className="grid-4">
              {[
                ["Delivered", fmtNum(row.sent), "texts sent"],
                ["Click rate", fmtPct(row.clicks / row.sent), `${fmtNum(row.clicks)} clicks`],
                ["Revenue", fmtMoney(row.revenue), `${fmtNum(row.orders)} orders`],
                ["Opt-outs", fmtNum(row.optOuts), fmtPct(row.optOuts / row.sent, 2)],
              ].map(([l, v, f]) => (
                <div className="card kpi" key={l}>
                  <div className="kpi-label">{l}</div>
                  <div className="kpi-value" style={{ fontSize: 24 }}>{v}</div>
                  <div className="kpi-foot">{f}</div>
                </div>
              ))}
            </div>
          )}
          {breakdown.length > 0 && (
            <div className="card card-b row" style={{ gap: 8 }}>
              <span className="small muted" style={{ marginRight: 6 }}>Send results</span>
              {breakdown.map((s) => (
                <Tag key={`${s.status}-${s.reason}`} s={s.status}>
                  {fmtNum(s.n)} {s.status}
                  {s.reason ? `, ${s.reason.replace(/_/g, " ")}` : ""}
                </Tag>
              ))}
              <span className="xs dim" style={{ marginLeft: "auto" }}>Held by quiet hours stays queued until the window ends.</span>
            </div>
          )}
          <MessageTable rows={msgs} />
        </div>
        <div className="sticky phone-wrap">
          <PhonePreview sender={config.storeName} bubbles={[{ from: "store", text: withFooter(fillSample(c.body)), media: c.mediaUrl }]} />
        </div>
      </div>
    </>
  );
}
