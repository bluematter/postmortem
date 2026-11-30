import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { describeSegment, parseSegment, resolveSegment } from "@/lib/segments";
import { campaignStats } from "@/lib/campaigns";
import { sendCampaignNowAction } from "../../actions";
import { MessageTable } from "@/components/MessageTable";

export default async function CampaignDetail({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const db = getDb();
  const c = db.select().from(schema.campaigns).where(eq(schema.campaigns.id, id)).get();
  if (!c) notFound();
  const segment = parseSegment(c.segment);
  const audience = c.status === "draft" || c.status === "scheduled" ? resolveSegment(segment).length : null;
  const stats = campaignStats(id);
  const msgs = db.select().from(schema.messages).where(eq(schema.messages.campaignId, id)).orderBy(desc(schema.messages.id)).all();

  return (
    <>
      <h1>{c.name}</h1>
      <div className="card">
        <p style={{ whiteSpace: "pre-wrap", marginTop: 0 }}>{c.body}</p>
        {c.mediaUrl && <img src={c.mediaUrl} alt="" style={{ maxWidth: 200, borderRadius: 6 }} />}
        <p className="small muted">
          Segment: {describeSegment(segment)}
          {audience != null && ` (${audience} subscribed now)`}. Status: <span className={`tag ${c.status}`}>{c.status}</span>
          {c.scheduledAt && ` Scheduled for ${new Date(c.scheduledAt).toLocaleString()}.`}
        </p>
        {(c.status === "draft" || c.status === "scheduled") && (
          <form action={sendCampaignNowAction}>
            <input type="hidden" name="id" value={c.id} />
            <button>Send now</button>
          </form>
        )}
      </div>
      {stats.length > 0 && (
        <>
          <h2>Results</h2>
          <div className="grid">
            {stats.map((s) => (
              <div className="card stat" key={`${s.status}-${s.reason}`}>
                <b>{s.n}</b>
                <span>
                  {s.status}
                  {s.reason ? ` (${s.reason})` : ""}
                </span>
              </div>
            ))}
          </div>
          <p className="small muted">Messages held by quiet hours stay queued and go out on the next scheduler run after the window ends.</p>
        </>
      )}
      <h2>Messages</h2>
      <MessageTable rows={msgs} />
    </>
  );
}
