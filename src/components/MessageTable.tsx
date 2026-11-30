import Link from "next/link";
import type { Message } from "@/db/schema";
import { Icon, Tag, fmtDate, fmtPhone } from "./ui";

export function MessageTable({ rows }: { rows: Message[] }) {
  if (!rows.length) return <div className="card card-b muted">No messages yet.</div>;
  return (
    <div className="card">
      <div className="table-wrap">
        <table className="t">
          <thead>
            <tr>
              <th>When</th>
              <th></th>
              <th>Phone</th>
              <th>Kind</th>
              <th>Status</th>
              <th>Body</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}>
                <td className="small muted nowrap num">{fmtDate(m.sentAt || m.createdAt, true)}</td>
                <td className={m.direction === "in" ? "up" : "dim"} title={m.direction === "in" ? "Inbound" : "Outbound"}>
                  <Icon name={m.direction === "in" ? "down" : "up"} size={13} stroke={2.2} />
                </td>
                <td className="num small nowrap">{m.subscriberId ? <Link className="link" href={`/subscribers/${m.subscriberId}`}>{fmtPhone(m.phone)}</Link> : fmtPhone(m.phone)}</td>
                <td className="small muted">{m.kind === "transactional" ? "auto reply" : m.kind}</td>
                <td className="nowrap">
                  <Tag s={m.status} />
                  {m.skipReason && <div className="xs dim" style={{ marginTop: 3 }}>{m.skipReason.replace(/_/g, " ")}</div>}
                  {m.status === "queued" && m.sendAfter && <div className="xs dim" style={{ marginTop: 3 }}>after {fmtDate(m.sendAfter, true)}</div>}
                </td>
                <td className="small" style={{ whiteSpace: "pre-wrap", color: "var(--text-2)", maxWidth: 640 }}>
                  {m.body}
                  {m.mediaUrl && <div className="xs"><a className="link" href={m.mediaUrl}>Image attached</a></div>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
