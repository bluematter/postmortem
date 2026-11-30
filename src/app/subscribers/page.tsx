import { desc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { addSubscriberAction, simulateInboundAction } from "../actions";
import { consentText } from "@/lib/flow-defaults";
import { joinKeywords } from "@/lib/inbound";

export default function Subscribers() {
  const db = getDb();
  const rows = db.select().from(schema.subscribers).orderBy(desc(schema.subscribers.id)).all();
  const suppressed = db.select().from(schema.suppressions).all();

  return (
    <>
      <h1>Subscribers</h1>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Add a subscriber</h2>
          <form action={addSubscriberAction} className="stack">
            <label>
              Phone
              <input name="phone" placeholder="+1 555 555 0123" required />
            </label>
            <div className="row">
              <label style={{ flex: 1 }}>
                First name
                <input name="firstName" />
              </label>
              <label style={{ flex: 1 }}>
                Timezone
                <input name="timezone" placeholder="America/New_York" />
              </label>
            </div>
            <p className="small muted">They get a text asking them to reply Y. Nothing marketing goes out until they do.</p>
            <p className="small muted">Consent text recorded: {consentText()}</p>
            <button>Send opt-in request</button>
          </form>
        </div>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Simulate an inbound text</h2>
          <form action={simulateInboundAction} className="stack">
            <label>
              From
              <input name="from" placeholder="+15555550199" required />
            </label>
            <label>
              Text
              <input name="body" placeholder={`${joinKeywords()[0]}, Y, STOP, HELP, START`} required />
            </label>
            <p className="small muted">
              Runs the same code as a real Twilio webhook. Try {joinKeywords().join("/")} from a new number, then Y, then STOP.
            </p>
            <button>Receive</button>
          </form>
        </div>
      </div>

      <h2>All subscribers ({rows.length})</h2>
      <div className="wrap">
        <table>
          <thead>
            <tr>
              <th>Phone</th>
              <th>Name</th>
              <th>Status</th>
              <th>Source</th>
              <th>Timezone</th>
              <th>Last order</th>
              <th>Joined</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id}>
                <td>{s.phone}</td>
                <td>{s.firstName}</td>
                <td>
                  <span className={`tag ${s.status}`}>{s.status}</span>
                </td>
                <td className="small">{s.source}</td>
                <td className="small">{s.timezone || "default"}</td>
                <td className="small">{s.lastOrderAt ? new Date(s.lastOrderAt).toLocaleDateString() : "never"}</td>
                <td className="small">{new Date(s.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Suppression list ({suppressed.length})</h2>
      <p className="small muted">Numbers here never get a message, whatever their subscriber status says.</p>
      <div className="wrap">
        <table>
          <thead>
            <tr>
              <th>Phone</th>
              <th>Reason</th>
              <th>Since</th>
            </tr>
          </thead>
          <tbody>
            {suppressed.map((s) => (
              <tr key={s.phone}>
                <td>{s.phone}</td>
                <td>{s.reason}</td>
                <td className="small">{new Date(s.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
