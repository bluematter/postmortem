"use client";

import { useState } from "react";

export function JoinForm({ consent }: { consent: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("busy");
    const res = await fetch("/api/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        phone: f.get("phone"),
        firstName: f.get("firstName"),
        consent: f.get("consent") === "on",
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        source: "form:hosted",
      }),
    });
    const json = await res.json();
    if (res.ok) setState("done");
    else {
      setError(json.error || "Something went wrong");
      setState("error");
    }
  }

  if (state === "done") return <p>Check your phone and reply Y to confirm.</p>;
  return (
    <form onSubmit={submit} className="stack">
      <label className="field">
        First name
        <input name="firstName" />
      </label>
      <label className="field">
        Mobile number
        <input name="phone" type="tel" required />
      </label>
      <label style={{ display: "flex", gap: 8, alignItems: "start" }}>
        <input type="checkbox" name="consent" required style={{ marginTop: 3 }} />
        <span className="small">{consent}</span>
      </label>
      {state === "error" && <div className="note warn small">{error}</div>}
      <button className="primary" disabled={state === "busy"}>Sign up</button>
    </form>
  );
}
