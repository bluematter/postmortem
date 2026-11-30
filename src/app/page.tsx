import { desc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { tickAction } from "./actions";
import { MessageTable } from "@/components/MessageTable";

export default function Dashboard() {
  const db = getDb();
  const count = (q: string) => (db.$client.prepare(q).get() as { n: number }).n;
  const stats = [
    ["Subscribed", count("select count(*) n from subscribers where status = 'subscribed'")],
    ["Pending opt-in", count("select count(*) n from subscribers where status = 'pending'")],
    ["Unsubscribed", count("select count(*) n from subscribers where status = 'unsubscribed'")],
    ["Messages sent", count("select count(*) n from messages where status = 'sent'")],
    ["Queued", count("select count(*) n from messages where status = 'queued'")],
    ["Attributed orders", count("select count(*) n from orders where subscriber_id is not null")],
  ] as const;
  const recent = db.select().from(schema.messages).orderBy(desc(schema.messages.id)).limit(15).all();

  return (
    <>
      <h1>Dashboard</h1>
      <div className="grid">
        {stats.map(([label, value]) => (
          <div className="card stat" key={label}>
            <b>{value}</b>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <div className="card">
        <form action={tickAction} className="row">
          <button>Run scheduler now</button>
          <span className="muted small">
            Sends due campaigns, flow messages and anything waiting out quiet hours. In production, call POST
            /api/cron/tick every minute.
          </span>
        </form>
      </div>
      <h2>Recent messages</h2>
      <MessageTable rows={recent} />
    </>
  );
}
