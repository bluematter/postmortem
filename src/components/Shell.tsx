"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./ui";

const NAV: [string, string, string, string][] = [
  ["/", "Overview", "grid", "D"],
  ["/flows", "Flows", "flow", "F"],
  ["/campaigns", "Campaigns", "send", "C"],
  ["/subscribers", "Subscribers", "users", "S"],
  ["/consent", "Consent log", "shield", "L"],
  ["/messages", "Messages", "chat", "M"],
  ["/settings", "Settings", "gear", ","],
];

const TITLES: Record<string, string> = { "/": "Overview" };

export function Nav() {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <nav className="nav">
      <div className="nav-label">Workspace</div>
      {NAV.slice(0, 4).map(([href, label, icon, key]) => (
        <Link key={href} href={href} className={active(href) ? "active" : ""}>
          <Icon name={icon} size={16} />
          {label}
          <span className="kbd">G {key}</span>
        </Link>
      ))}
      <div className="nav-label">Records</div>
      {NAV.slice(4).map(([href, label, icon, key]) => (
        <Link key={href} href={href} className={active(href) ? "active" : ""}>
          <Icon name={icon} size={16} />
          {label}
          <span className="kbd">G {key}</span>
        </Link>
      ))}
    </nav>
  );
}

export function Crumbs({ store }: { store: string }) {
  const path = usePathname();
  const base = NAV.find(([href]) => href !== "/" && path.startsWith(href));
  const parts = path.split("/").filter(Boolean);
  const leaf = parts.length > 1 ? (parts[1] === "new" ? "New campaign" : decodeURIComponent(parts[1]).replace(/_/g, " ")) : null;
  return (
    <div className="crumbs">
      <span>{store}</span>
      <Icon name="right" size={12} />
      {base ? (
        leaf ? (
          <>
            <Link href={base[0]}>{base[1]}</Link>
            <Icon name="right" size={12} />
            <b style={{ textTransform: leaf === "New campaign" ? "none" : "capitalize" }}>{/^\d+$/.test(leaf) ? `#${leaf}` : leaf}</b>
          </>
        ) : (
          <b>{base[1]}</b>
        )
      ) : (
        <b>{TITLES[path] ?? "Overview"}</b>
      )}
    </div>
  );
}

// Linear style keyboard navigation: G then a letter, C for a new campaign, / to search, ? for help.
export function Shortcuts() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const g = useRef(0);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (t.closest("input, textarea, select, [contenteditable]")) {
        if (e.key === "Escape") t.blur();
        return;
      }
      const k = e.key.toLowerCase();
      if (Date.now() - g.current < 1200) {
        const hit = NAV.find(([, , , key]) => key.toLowerCase() === k);
        g.current = 0;
        if (hit) {
          e.preventDefault();
          router.push(hit[0]);
        }
        return;
      }
      if (k === "g") g.current = Date.now();
      else if (k === "c") {
        e.preventDefault();
        router.push("/campaigns/new");
      } else if (k === "/") {
        const s = document.querySelector<HTMLInputElement>("[data-search]");
        if (s) {
          e.preventDefault();
          s.focus();
        }
      } else if (e.key === "?") setOpen((o) => !o);
      else if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);
  if (!open) return null;
  return (
    <div className="overlay" onClick={() => setOpen(false)}>
      <div className="card" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <b>Keyboard shortcuts</b>
          <span className="kbd">Esc</span>
        </div>
        <div className="keys">
          {NAV.map(([href, label, , key]) => (
            <div key={href} style={{ display: "contents" }}>
              <span className="muted">Go to {label.toLowerCase()}</span>
              <span><span className="kbd">G</span> <span className="kbd">{key}</span></span>
            </div>
          ))}
          <span className="muted">New campaign</span>
          <span><span className="kbd">C</span></span>
          <span className="muted">Search</span>
          <span><span className="kbd">/</span></span>
          <span className="muted">Save campaign or flow</span>
          <span><span className="kbd">⌘</span> <span className="kbd">Enter</span></span>
        </div>
      </div>
    </div>
  );
}
