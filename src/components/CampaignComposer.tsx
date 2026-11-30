"use client";

import { useState } from "react";

type Props = {
  action: (f: FormData) => void | Promise<void>;
  hasAnthropic: boolean;
  hasWireflow: boolean;
  wireflowSignupUrl: string;
};

export function CampaignComposer({ action, hasAnthropic, hasWireflow, wireflowSignupUrl }: Props) {
  const [body, setBody] = useState("");
  const [segmentType, setSegmentType] = useState("all");
  const [brief, setBrief] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [imagePrompt, setImagePrompt] = useState("");
  const [busy, setBusy] = useState<"" | "copy" | "image">("");
  const [scheduleLocal, setScheduleLocal] = useState("");

  async function suggest() {
    setBusy("copy");
    const res = await fetch("/api/ai/copy", { method: "POST", body: JSON.stringify({ brief: brief || body }) });
    const json = await res.json();
    setSuggestions(json.suggestions ?? []);
    setNote(json.note ?? "");
    setBusy("");
  }

  async function makeImage() {
    setBusy("image");
    const res = await fetch("/api/ai/image", { method: "POST", body: JSON.stringify({ prompt: imagePrompt || brief || body }) });
    const json = await res.json();
    setMediaUrl(json.ok ? json.url : json.placeholderUrl);
    setNote(json.ok ? "" : json.error);
    setBusy("");
  }

  return (
    <form action={action} className="stack">
      <label>
        Name
        <input name="name" placeholder="Spring restock" required />
      </label>

      <label>
        Message
        <textarea name="body" value={body} onChange={(e) => setBody(e.target.value)} required />
      </label>
      <p className="small muted">
        {body.length} characters. Use {"{{first_name}}"} to personalize. &quot;Reply STOP to opt out&quot; is added
        automatically if the message does not mention STOP.
      </p>

      <div className="card" style={{ background: "#fafaf7" }}>
        <div className="row">
          <label style={{ flex: 1 }}>
            Brief for AI copy
            <input value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="Hoodie back in stock, 10% off this weekend" />
          </label>
          <button type="button" className="ghost" onClick={suggest} disabled={!!busy}>
            {busy === "copy" ? "Thinking..." : "Suggest copy"}
          </button>
        </div>
        {!hasAnthropic && <p className="small muted">No ANTHROPIC_API_KEY set, so suggestions are examples.</p>}
        {suggestions.map((s) => (
          <button type="button" key={s} className="suggestion" onClick={() => setBody(s)}>
            {s}
          </button>
        ))}
      </div>

      <div className="card" style={{ background: "#fafaf7" }}>
        <div className="row">
          <label style={{ flex: 1 }}>
            MMS image prompt (optional)
            <input value={imagePrompt} onChange={(e) => setImagePrompt(e.target.value)} placeholder="Green hoodie on a wooden table, soft daylight" />
          </label>
          <button type="button" className="ghost" onClick={makeImage} disabled={!!busy}>
            {busy === "image" ? "Generating..." : "Generate image"}
          </button>
        </div>
        {!hasWireflow && (
          <p className="small muted">
            Images are made with Wireflow. No key set, so you get a placeholder.{" "}
            <a href={wireflowSignupUrl} target="_blank" rel="noreferrer">
              Get a free Wireflow key
            </a>
          </p>
        )}
        <label>
          Media URL
          <input name="mediaUrl" value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} placeholder="https://..." />
        </label>
        {mediaUrl && <img src={mediaUrl} alt="" style={{ maxWidth: 200, marginTop: 8, borderRadius: 6 }} />}
      </div>

      {note && <div className="notice small">{note}</div>}

      <div className="row">
        <label>
          Segment
          <select name="segmentType" value={segmentType} onChange={(e) => setSegmentType(e.target.value)}>
            <option value="all">All subscribers</option>
            <option value="purchased">Bought a product</option>
            <option value="no_order_days">No order in N days</option>
          </select>
        </label>
        {segmentType === "purchased" && (
          <label>
            Product id or title
            <input name="product" placeholder="hoodie" required />
          </label>
        )}
        {segmentType === "no_order_days" && (
          <label>
            Days
            <input name="days" type="number" min={1} defaultValue={30} />
          </label>
        )}
      </div>

      <label>
        Schedule (leave empty to save as draft)
        <input type="datetime-local" value={scheduleLocal} onChange={(e) => setScheduleLocal(e.target.value)} />
      </label>
      {/* Browser time converted to UTC so the server's timezone does not matter */}
      <input type="hidden" name="scheduledAt" value={scheduleLocal ? new Date(scheduleLocal).toISOString() : ""} />

      <button>Save campaign</button>
    </form>
  );
}
