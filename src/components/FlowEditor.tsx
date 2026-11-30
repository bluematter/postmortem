"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { FlowMeta } from "@/lib/flow-meta";
import { fillSample, smsLength, withFooter } from "@/lib/sms-length";
import { PhonePreview } from "./PhonePreview";
import { Icon } from "./ui";

type Props = {
  action: (f: FormData) => void | Promise<void>;
  flow: { key: string; enabled: boolean; delayMinutes: number; body: string; mediaUrl: string | null };
  meta: FlowMeta;
  store: string;
  quiet: string;
  cap: string;
};

const UNITS = [
  ["minutes", 1],
  ["hours", 60],
  ["days", 1440],
] as const;

function split(min: number): [number, number] {
  if (min && min % 1440 === 0) return [min / 1440, 1440];
  if (min && min % 60 === 0) return [min / 60, 60];
  return [min, 1];
}

export function FlowEditor({ action, flow, meta, store, quiet, cap }: Props) {
  const [enabled, setEnabled] = useState(flow.enabled);
  const [amount, setAmount] = useState(split(flow.delayMinutes)[0]);
  const [unit, setUnit] = useState(split(flow.delayMinutes)[1]);
  const [body, setBody] = useState(flow.body);
  const [media, setMedia] = useState(flow.mediaUrl ?? "");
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
  const rendered = withFooter(fillSample(body));
  const len = smsLength(rendered, !!media);

  function insert(tag: string) {
    const el = ta.current;
    const t = `{{${tag}}}`;
    if (!el) return setBody((b) => b + t);
    const [a, z] = [el.selectionStart, el.selectionEnd];
    const next = body.slice(0, a) + t + body.slice(z);
    setBody(next);
    caretAt.current = a + t.length;
  }

  return (
    <form
      ref={formRef}
      action={action}
      className="builder"
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") formRef.current?.requestSubmit();
      }}
    >
      <input type="hidden" name="key" value={flow.key} />
      <input type="hidden" name="delayMinutes" value={amount * unit} />
      {enabled && <input type="hidden" name="enabled" value="on" />}

      <div className="steps">
        <Step icon="bolt" tone="accent" kind="Trigger" title={meta.trigger}>
          <div className="small muted" style={{ marginTop: 4 }}>{meta.source}</div>
          {!meta.wired && (
            <div className="note warn" style={{ marginTop: 12 }}>
              <Icon name="info" size={14} />
              <span>Postmortem does not collect product view events yet, so this flow cannot run. The message is saved for when it does.</span>
            </div>
          )}
        </Step>

        <Step icon="clock" tone="" kind="Wait" title={amount === 0 ? "Send right away" : `Wait ${amount} ${UNITS.find((u) => u[1] === unit)![0].replace(/s$/, amount === 1 ? "" : "s")}`}>
          <div className="row" style={{ marginTop: 10 }}>
            <input type="number" min={0} value={amount} onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))} style={{ width: 96 }} aria-label="Delay" />
            <div className="seg-ctl">
              {UNITS.map(([label, mult]) => (
                <button type="button" key={label} className={unit === mult ? "sel" : ""} onClick={() => setUnit(mult)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        </Step>

        <Step icon="filter" tone="info" kind="Condition" title="Only continue if">
          <div className="checks">
            {meta.exit.map((x) => (
              <div className="check" key={x}><Icon name="check" size={14} stroke={2.2} />{x}</div>
            ))}
          </div>
        </Step>

        <Step icon="shield" tone="info" kind="Compliance gate" title="Checked again the second it sends">
          <div className="checks">
            <div className="check"><Icon name="check" size={14} stroke={2.2} />Confirmed opt-in on file</div>
            <div className="check"><Icon name="check" size={14} stroke={2.2} />Not on the suppression list</div>
            <div className="check"><Icon name="moon" size={14} />Outside quiet hours, {quiet}</div>
            <div className="check"><Icon name="filter" size={14} />{cap}</div>
          </div>
        </Step>

        <Step icon="chat" tone="sand" kind="Message" title={len.mms ? "MMS with image" : `SMS, ${len.segments || 0} segment${len.segments === 1 ? "" : "s"}`}>
          <div className="editor" style={{ marginTop: 10 }}>
            <textarea ref={ta} name="body" value={body} onChange={(e) => setBody(e.target.value)} required />
            <div className="editor-bar">
              <div className="chips">
                {meta.tags.map((t) => (
                  <button type="button" key={t} className="chip" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(t)}>
                    {`{{${t}}}`}
                  </button>
                ))}
              </div>
              <Counter len={len} />
            </div>
          </div>
          <label className="field" style={{ marginTop: 10 }}>
            Image URL for MMS (optional)
            <input name="mediaUrl" value={media} onChange={(e) => setMedia(e.target.value)} placeholder="https://..." />
          </label>
        </Step>

        <Step icon="dollar" tone="accent" kind="Result" title="Orders within 5 days count toward this flow" last>
          <div className="small muted" style={{ marginTop: 4 }}>Revenue on the Flows page and the Overview uses the same rule.</div>
        </Step>

        <div className="sendbar" style={{ marginLeft: 54 }}>
          <button type="button" className={`switch ${enabled ? "on" : ""}`} disabled={!meta.wired} onClick={() => setEnabled((v) => !v)} aria-label="Enabled" />
          <span className="small" style={{ color: enabled ? "var(--accent)" : "var(--muted)" }}>{enabled ? "Live" : "Off"}</span>
          <span className="small muted">Changes apply to messages queued from now on.</span>
          <button className="primary" style={{ marginLeft: "auto" }}>
            Save flow <span className="kbd">⌘</span><span className="kbd">Enter</span>
          </button>
        </div>
      </div>

      <div className="sticky phone-wrap">
        <PhonePreview sender={store} bubbles={[{ from: "store", text: rendered, media: media || null }]} />
        <div className="phone-caption">Preview uses sample values: first name Maya. The opt-out line is added when the text does not mention STOP.</div>
      </div>
    </form>
  );
}

export function Counter({ len }: { len: ReturnType<typeof smsLength> }) {
  const used = len.chars / len.limit;
  return (
    <div className="counter">
      {len.mms ? (
        <span><b>MMS</b> {len.chars} / 1,600</span>
      ) : (
        <span>
          <b className="num">{len.chars}</b> / {len.limit} · {len.encoding} · <b>{len.segments}</b> segment{len.segments === 1 ? "" : "s"}
        </span>
      )}
      <span className={`meter ${!len.mms && len.segments > 1 ? "over" : ""}`}>
        <i style={{ width: `${Math.min(100, used * 100)}%` }} />
      </span>
    </div>
  );
}

function Step({ icon, tone, kind, title, children, last }: { icon: string; tone: string; kind: string; title: string; children?: React.ReactNode; last?: boolean }) {
  return (
    <div className="step">
      <div className="step-rail">
        <div className={`step-dot ${tone}`}>
          <Icon name={icon} size={17} />
        </div>
        {!last && <div className="step-line" />}
      </div>
      <div className="card card-b step-card">
        <div className="step-kind">{kind}</div>
        <div className="step-title">{title}</div>
        {children}
      </div>
    </div>
  );
}
