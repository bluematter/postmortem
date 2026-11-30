import { getDb, schema } from "@/db";
import { updateFlowAction } from "../actions";

const INFO: Record<string, { title: string; help: string }> = {
  welcome: { title: "Welcome", help: "Sent after someone confirms their opt-in. Variables: {{first_name}}." },
  abandoned_cart: {
    title: "Abandoned cart",
    help: "Triggered by the Shopify checkouts/create webhook for subscribed numbers. Cancelled when the order comes in. Variables: {{first_name}}, {{cart_url}}.",
  },
};

export default function Flows() {
  const rows = getDb().select().from(schema.flows).all();
  return (
    <>
      <h1>Flows</h1>
      {rows.map((f) => (
        <div className="card" key={f.key}>
          <h2 style={{ marginTop: 0 }}>{INFO[f.key]?.title ?? f.key}</h2>
          <p className="small muted">{INFO[f.key]?.help}</p>
          <form action={updateFlowAction} className="stack">
            <input type="hidden" name="key" value={f.key} />
            <label style={{ display: "flex", gap: 8, alignItems: "center", color: "inherit" }}>
              <input type="checkbox" name="enabled" defaultChecked={f.enabled} /> Enabled
            </label>
            <label>
              Delay (minutes)
              <input name="delayMinutes" type="number" min={0} defaultValue={f.delayMinutes} />
            </label>
            <label>
              Message
              <textarea name="body" defaultValue={f.body} />
            </label>
            <label>
              Media URL (optional)
              <input name="mediaUrl" defaultValue={f.mediaUrl ?? ""} />
            </label>
            <button>Save</button>
          </form>
        </div>
      ))}
    </>
  );
}
