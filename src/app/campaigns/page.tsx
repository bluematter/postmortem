import Link from "next/link";
import { desc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { describeSegment, parseSegment } from "@/lib/segments";

export default function Campaigns() {
  const rows = getDb().select().from(schema.campaigns).orderBy(desc(schema.campaigns.id)).all();
  return (
    <>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>Campaigns</h1>
        <Link className="btn" href="/campaigns/new">
          New campaign
        </Link>
      </div>
      <div className="wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Segment</th>
              <th>Status</th>
              <th>Scheduled / sent</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link href={`/campaigns/${c.id}`}>{c.name}</Link>
                </td>
                <td className="small">{describeSegment(parseSegment(c.segment))}</td>
                <td>
                  <span className={`tag ${c.status}`}>{c.status}</span>
                </td>
                <td className="small">
                  {c.sentAt ? new Date(c.sentAt).toLocaleString() : c.scheduledAt ? new Date(c.scheduledAt).toLocaleString() : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
