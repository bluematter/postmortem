"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { fillSample, smsLength, withFooter } from "@/lib/sms-length";
import { PhonePreview, type Bubble } from "./PhonePreview";
import { Counter } from "./FlowEditor";
import { Icon, fmtNum } from "./ui";

type Props = {
  action: (f: FormData) => void | Promise<void>;
  hasAnthropic: boolean;
  hasWireflow: boolean;
  wireflowSignupUrl: string;
  store: string;
  stopReply: string;
  helpReply: string;
  quietStart: number;
  quietEnd: number;
  quietLabel: string;
  capLabel: string;
  audience: { all: number; products: { title: string; buyers: number }[]; noOrder: Record<string, number> };
};

const pad = (n: number) => String(n).padStart(2, "0");
const toLocal = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
function nextAt(dayOffset: number, hour: number, weekday?: number) {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  if (weekday != null) while (d.getDay() !== weekday || d <= new Date()) d.setDate(d.getDate() + 1);
  d.setHours(hour, 0, 0, 0);
  return toLocal(d);
}

export function CampaignComposer(p: Props) {
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [segmentType, setSegmentType] = useState<"all" | "purchased" | "no_order_days">("all");
  const [product, setProduct] = useState(p.audience.products[0]?.title ?? "");
  const [days, setDays] = useState("60");
  const [mediaUrl, setMediaUrl] = useState("");
  const [mode, setMode] = useState<"draft" | "schedule">("schedule");
  const [scheduleLocal, setScheduleLocal] = useState(() => nextAt(1, 10));
  const [reply, setReply] = useState<"" | "STOP" | "HELP">("");
  const [focused, setFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"" | "copy" | "image">("");
  const ta = useRef<HTMLTextAreaElement>(null);
  // Put the cursor after an inserted merge tag in the same frame as the new value.
  const caretAt = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (caretAt.current == null || !ta.current) return;
    ta.current.focus();
    ta.current.setSelectionRange(caretAt.current, caretAt.current);
    caretAt.current = null;
  }, [body]);
  const formRef = useRef<HTMLFormElement>(null);

  const audience =
    segmentType === "all"
      ? p.audience.all
      : segmentType === "purchased"
        ? p.audience.products.find((x) => x.title === product)?.buyers ?? 0
        : p.audience.noOrder[days] ?? 0;
  const rendered = body.trim() ? withFooter(fillSample(body)) : "";
  const len = smsLength(rendered, !!mediaUrl);
  const schedHour = scheduleLocal ? new Date(scheduleLocal).getHours() : null;
  const lateOrEarly = schedHour != null && mode === "schedule" && (schedHour >= p.quietStart || schedHour < p.quietEnd);

  const bubbles: Bubble[] = rendered || mediaUrl ? [{ from: "store", text: rendered, media: mediaUrl || null }] : [];
  if (reply && bubbles.length) bubbles.push({ from: "me", text: reply }, { from: "store", text: reply === "STOP" ? p.stopReply : p.helpReply });

  function insert(tag: string) {
    const el = ta.current;
    const t = `{{${tag}}}`;
    if (!el) return setBody((b) => b + t);
    const [a, z] = [el.selectionStart, el.selectionEnd];
    setBody(body.slice(0, a) + t + body.slice(z));
    caretAt.current = a + t.length;
  }

  async function suggest() {
    setBusy("copy");
    const res = await fetch("/api/ai/copy", { method: "POST", body: JSON.stringify({ brief: body || name }) });
    const json = await res.json();
    setSuggestions(json.suggestions ?? []);
    setNote(json.note ?? "");
    setBusy("");
  }

  async function makeImage() {
    setBusy("image");
    const res = await fetch("/api/ai/image", { method: "POST", body: JSON.stringify({ prompt: name || body }) });
    const json = await res.json();
    setMediaUrl(json.ok ? json.url : json.placeholderUrl);
    setNote(json.ok ? "" : json.error);
    setBusy("");
  }

  return (
    <form
      ref={formRef}
      action={p.action}
      className="composer"
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") formRef.current?.requestSubmit();
      }}
    >
      <input type="hidden" name="segmentType" value={segmentType} />
      {segmentType === "purchased" && <input type="hidden" name="product" value={product} />}
      {segmentType === "no_order_days" && <input type="hidden" name="days" value={days} />}
      {/* Browser time converted to UTC so the server's timezone does not matter */}
      <input type="hidden" name="scheduledAt" value={mode === "schedule" && scheduleLocal ? new Date(scheduleLocal).toISOString() : ""} />

      <div className="composer-left">
        <input className="title-input" name="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name this campaign" required aria-label="Campaign name" />

        <div className="card">
          <div className="card-h">
            <span className="section-n">1</span>
            <h3>Audience</h3>
            <span className="sub">Only confirmed subscribers. Pending and opted-out numbers are never included.</span>
          </div>
          <div className="card-b">
            <div className="seg-options">
              <div className={`seg-opt ${segmentType === "all" ? "sel" : ""}`} onClick={() => setSegmentType("all")} role="button">
                <span className="t">All subscribers</span>
                <span className="n">{fmtNum(p.audience.all)}</span>
                <span className="d">Everyone who confirmed with Y</span>
              </div>
              <div className={`seg-opt ${segmentType === "purchased" ? "sel" : ""}`} onClick={() => setSegmentType("purchased")} role="button">
                <span className="t">Bought a product</span>
                <span className="n">{fmtNum(p.audience.products.find((x) => x.title === product)?.buyers ?? 0)}</span>
                <select value={product} onChange={(e) => setProduct(e.target.value)} onClick={(e) => e.stopPropagation()} aria-label="Product">
                  {p.audience.products.map((x) => (
                    <option key={x.title} value={x.title}>{x.title}</option>
                  ))}
                </select>
              </div>
              <div className={`seg-opt ${segmentType === "no_order_days" ? "sel" : ""}`} onClick={() => setSegmentType("no_order_days")} role="button">
                <span className="t">Lapsed customers</span>
                <span className="n">{fmtNum(p.audience.noOrder[days] ?? 0)}</span>
                <select value={days} onChange={(e) => setDays(e.target.value)} onClick={(e) => e.stopPropagation()} aria-label="Days without an order">
                  {Object.keys(p.audience.noOrder).map((d) => (
                    <option key={d} value={d}>No order in {d} days</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-h">
            <span className="section-n">2</span>
            <h3>Message</h3>
            <div className="right">
              <button type="button" className="sm ghost" onClick={suggest} disabled={!!busy}>
                <Icon name="sparkle" size={13} />
                {busy === "copy" ? "Writing..." : "Suggest copy"}
              </button>
            </div>
          </div>
          <div className="card-b stack">
            <div className="editor">
              <textarea
                ref={ta}
                name="body"
                value={body}
                onChange={(e) => {
                  setBody(e.target.value);
                  setReply("");
                }}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                placeholder="Write the text. Keep it short, say who it's from, give one link."
                required
              />
              <div className="editor-bar">
                <div className="chips">
                  <span className="xs dim" style={{ marginRight: 2 }}>Insert</span>
                  <button type="button" className="chip" onMouseDown={(e) => e.preventDefault()} onClick={() => insert("first_name")}>{"{{first_name}}"}</button>
                  <button type="button" className="chip" onMouseDown={(e) => e.preventDefault()} onClick={() => insert("cart_url")} title="Their open cart, or your store when they have none">{"{{cart_url}}"}</button>
                </div>
                <Counter len={len} />
              </div>
            </div>
            {suggestions.length > 0 && (
              <div className="stack" style={{ gap: 6 }}>
                {!p.hasAnthropic && <span className="xs dim">No ANTHROPIC_API_KEY set, so these are examples.</span>}
                {suggestions.map((s) => (
                  <button type="button" key={s} className="seg-opt" style={{ fontWeight: 450 }} onClick={() => setBody(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}
            <div className="note">
              <Icon name="info" size={14} />
              <span>&quot;Reply STOP to opt out&quot; is added and counted when the text does not mention STOP. Links stay as typed.</span>
            </div>
            <div className="row" style={{ alignItems: "flex-end" }}>
              <label className="field" style={{ flex: 1 }}>
                Image for MMS (optional)
                <input name="mediaUrl" value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} placeholder="https://..." />
              </label>
              <button type="button" onClick={makeImage} disabled={!!busy}>
                <Icon name="image" size={14} />
                {busy === "image" ? "Generating..." : "Generate image"}
              </button>
              {mediaUrl && (
                <button type="button" className="ghost" onClick={() => setMediaUrl("")}>
                  Remove
                </button>
              )}
            </div>
            {!p.hasWireflow && !mediaUrl && (
              <span className="xs dim">
                Images are made with Wireflow. No key set, so you get a placeholder.{" "}
                <a className="link" href={p.wireflowSignupUrl} target="_blank" rel="noreferrer">Get a free key</a>
              </span>
            )}
            {note && <div className="note warn small"><Icon name="info" size={14} /><span>{note}</span></div>}
          </div>
        </div>

        <div className="card">
          <div className="card-h">
            <span className="section-n">3</span>
            <h3>Send time</h3>
            <div className="right seg-ctl">
              <button type="button" className={mode === "schedule" ? "sel" : ""} onClick={() => setMode("schedule")}>Schedule</button>
              <button type="button" className={mode === "draft" ? "sel" : ""} onClick={() => setMode("draft")}>Save as draft</button>
            </div>
          </div>
          <div className="card-b stack">
            {mode === "schedule" ? (
              <div className="row">
                <input type="datetime-local" value={scheduleLocal} onChange={(e) => setScheduleLocal(e.target.value)} style={{ width: 240 }} aria-label="Send at" />
                <button type="button" className="sm" onClick={() => setScheduleLocal(nextAt(1, 10))}>Tomorrow 10 AM</button>
                <button type="button" className="sm" onClick={() => setScheduleLocal(nextAt(0, 11, 6))}>Saturday 11 AM</button>
                <button type="button" className="sm" onClick={() => setScheduleLocal(nextAt(0, 12, 1))}>Monday noon</button>
              </div>
            ) : (
              <span className="small muted">Saved drafts can be sent from the campaign page whenever you are ready.</span>
            )}
            <div className={`note ${lateOrEarly ? "warn" : ""}`}>
              <Icon name="moon" size={14} />
              <span>
                {lateOrEarly ? "That time is inside quiet hours here. " : ""}
                Quiet hours are {p.quietLabel} in each subscriber&apos;s own timezone. Anyone inside the window gets the text when it ends. {p.capLabel}.
              </span>
            </div>
          </div>
        </div>

        <div className="sendbar">
          <div>
            <div className="num" style={{ fontSize: 15 }}>
              {fmtNum(audience)} <span className="muted" style={{ fontFamily: "var(--sans)", fontSize: 13 }}>recipients</span>
            </div>
            <div className="xs muted">
              {len.mms ? `${fmtNum(audience)} MMS` : `${fmtNum(audience * Math.max(len.segments, 1))} SMS segments`} · consent checked again at send
            </div>
          </div>
          <button className="primary" style={{ marginLeft: "auto" }}>
            {mode === "schedule" ? "Schedule campaign" : "Save draft"}
            <span className="kbd">⌘</span>
            <span className="kbd">Enter</span>
          </button>
        </div>
      </div>

      <div className="sticky phone-wrap" id="composer-phone">
        <PhonePreview sender={p.store} bubbles={bubbles} caret={focused && !reply} placeholder="Your text shows up here as you type." id="phone" />
        <div className="phone-tools">
          <span className="xs dim">Test a reply:</span>
          <button type="button" className={`sm ${reply === "STOP" ? "primary" : ""}`} onClick={() => setReply(reply === "STOP" ? "" : "STOP")} disabled={!bubbles.length}>STOP</button>
          <button type="button" className={`sm ${reply === "HELP" ? "primary" : ""}`} onClick={() => setReply(reply === "HELP" ? "" : "HELP")} disabled={!bubbles.length}>HELP</button>
        </div>
        <div className="phone-caption">Sample values: first name Maya, cart link nbcoffee.co/c/8hq2x. Replies show the exact text {p.store} sends back.</div>
      </div>
    </form>
  );
}
