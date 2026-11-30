import type { ReactNode } from "react";

export type Bubble = { from: "store" | "me"; text: string; media?: string | null };

const LINK = /((?:https?:\/\/)?(?:[a-z0-9-]+\.)+(?:co|com|io|shop|store|net|org|ai)(?:\/[^\s]*[^\s.,!?;:)])?)/gi;

function linkify(text: string): ReactNode[] {
  return text.split(LINK).map((part, i) => (i % 2 ? <span key={i} className="lnk">{part}</span> : part));
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

// A plain iPhone Messages screen. Messages from the store are grey on the left, replies green on the right (SMS).
export function PhonePreview({ sender, bubbles, caret = false, placeholder, time = "9:41", id }: { sender: string; bubbles: Bubble[]; caret?: boolean; placeholder?: string; time?: string; id?: string }) {
  const lastMe = bubbles.map((b) => b.from).lastIndexOf("me");
  return (
    <div className="phone" id={id}>
      <div className="screen">
        <div className="island" />
        <div className="statusbar">
          <span>{time}</span>
          <span className="icons">
            <svg width="18" height="12" viewBox="0 0 18 12" fill="#000" aria-hidden>
              <rect x="0" y="8" width="3" height="4" rx="0.8" />
              <rect x="5" y="5.5" width="3" height="6.5" rx="0.8" />
              <rect x="10" y="3" width="3" height="9" rx="0.8" />
              <rect x="15" y="0" width="3" height="12" rx="0.8" />
            </svg>
            <svg width="16" height="12" viewBox="0 0 16 12" fill="#000" aria-hidden>
              <path d="M8 2.2c2.3 0 4.4.9 6 2.4l1.2-1.3A10.3 10.3 0 0 0 8 .4C5.3.4 2.7 1.4.8 3.3L2 4.6a8.5 8.5 0 0 1 6-2.4Zm0 3.6c1.3 0 2.5.5 3.4 1.3l1.2-1.3A6.8 6.8 0 0 0 8 4c-1.7 0-3.3.6-4.6 1.8l1.2 1.3c.9-.8 2.1-1.3 3.4-1.3Zm0 3.5c-.6 0-1.1.2-1.5.6L8 11.5l1.5-1.6c-.4-.4-.9-.6-1.5-.6Z" />
            </svg>
            <svg width="27" height="13" viewBox="0 0 27 13" aria-hidden>
              <rect x="0.5" y="0.5" width="23" height="12" rx="3.5" fill="none" stroke="#000" strokeOpacity="0.4" />
              <rect x="2" y="2" width="17" height="9" rx="2" fill="#000" />
              <path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2Z" fill="#000" fillOpacity="0.45" />
            </svg>
          </span>
        </div>
        <div className="msg-head">
          <svg className="back" width="12" height="20" viewBox="0 0 12 20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M10 2 2 10l8 8" />
          </svg>
          <div className="av">{initials(sender) || "?"}</div>
          <div className="nm">
            {sender}
            <svg width="7" height="11" viewBox="0 0 7 11" fill="none" stroke="#8a8a8e" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
              <path d="m1.5 1.5 4 4-4 4" />
            </svg>
          </div>
        </div>
        <div className="thread">
          <div className="meta">
            <b>Text Message</b>
            <br />
            Today {time} AM
          </div>
          {bubbles.length === 0 && placeholder && <div className="bub in tail placeholder"><span className="txt">{placeholder}</span></div>}
          {bubbles.map((b, i) => {
            const next = bubbles[i + 1];
            const tail = !next || next.from !== b.from;
            const dir = b.from === "store" ? "in" : "out";
            const isLastStore = caret && i === bubbles.length - 1 && b.from === "store";
            return (
              <div key={i} style={{ display: "contents" }}>
                {i > 0 && bubbles[i - 1].from !== b.from && <div className="spacer" />}
                {b.media && <div className="mms"><img src={b.media} alt="" /></div>}
                {b.text && (
                  <div className={`bub ${dir}${tail ? " tail" : ""}`}>
                    <span className="txt">
                      {linkify(b.text)}
                      {isLastStore && <span className="caret" />}
                    </span>
                  </div>
                )}
                {i === lastMe && <div className="delivered">Delivered</div>}
              </div>
            );
          })}
        </div>
        <div className="composebar">
          <div className="plus">
            <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M8 2v12M2 8h12" />
            </svg>
          </div>
          <div className="fld">
            <span>Text Message</span>
            <svg width="14" height="18" viewBox="0 0 14 18" fill="none" stroke="#a1a1a6" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
              <rect x="4" y="1" width="6" height="10" rx="3" />
              <path d="M1.5 8.5a5.5 5.5 0 0 0 11 0M7 14v3" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
