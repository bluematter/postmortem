import type { Message } from "@/db/schema";

export function MessageTable({ rows }: { rows: Message[] }) {
  if (!rows.length) return <p className="muted">No messages yet.</p>;
  return (
    <div className="wrap">
      <table>
        <thead>
          <tr>
            <th>When</th>
            <th>Dir</th>
            <th>Phone</th>
            <th>Kind</th>
            <th>Status</th>
            <th>Body</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.id}>
              <td className="small muted">{new Date(m.sentAt || m.createdAt).toLocaleString()}</td>
              <td>{m.direction === "in" ? "in" : "out"}</td>
              <td>{m.phone}</td>
              <td className="small">{m.kind}</td>
              <td>
                <span className={`tag ${m.status}`}>{m.status}</span>
                {m.skipReason && <div className="small muted">{m.skipReason}</div>}
                {m.status === "queued" && m.sendAfter && <div className="small muted">after {new Date(m.sendAfter).toLocaleString()}</div>}
              </td>
              <td style={{ whiteSpace: "pre-wrap" }}>
                {m.body}
                {m.mediaUrl && (
                  <div className="small">
                    <a href={m.mediaUrl}>media</a>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
