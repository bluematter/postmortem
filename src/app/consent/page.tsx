import { desc } from "drizzle-orm";
import { getDb, schema } from "@/db";

export default function ConsentLog() {
  const rows = getDb().select().from(schema.consentEvents).orderBy(desc(schema.consentEvents.id)).limit(500).all();
  return (
    <>
      <h1>Consent log</h1>
      <p className="muted">
        Append only. Every opt-in request, confirmation, opt-out and HELP request, with the exact text the person agreed
        to. Export it with <code>sqlite3 data/sms.db &quot;select * from consent_events&quot;</code>.
      </p>
      <div className="wrap">
        <table>
          <thead>
            <tr>
              <th>When (UTC)</th>
              <th>Phone</th>
              <th>Event</th>
              <th>Source</th>
              <th>Consent text</th>
              <th>IP / agent</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id}>
                <td className="small">{e.createdAt}</td>
                <td>{e.phone}</td>
                <td>
                  <span className="tag">{e.type}</span>
                </td>
                <td className="small">{e.source}</td>
                <td className="small">{e.consentText}</td>
                <td className="small muted">
                  {e.ip}
                  {e.userAgent && <div>{e.userAgent.slice(0, 60)}</div>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
