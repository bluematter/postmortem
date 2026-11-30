import { getDb, schema } from "@/db";
import { normalizePhone } from "./phone";
import { nowIso } from "./time";
import { COPY, keywordConsentText } from "./flow-defaults";
import { sendTransactional } from "./send";
import { confirmSubscriber, findByPhone, logConsent, optInAgain, optOut, requestSignup } from "./subscribers";

export const STOP_WORDS = ["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT", "OPTOUT", "REVOKE"];
export const HELP_WORDS = ["HELP", "INFO"];
export const START_WORDS = ["START", "UNSTOP"];
export const CONFIRM_WORDS = ["Y", "YES"];

export function joinKeywords() {
  return (process.env.JOIN_KEYWORDS || "JOIN")
    .split(",")
    .map((k) => k.trim().toUpperCase())
    .filter(Boolean);
}

export type InboundResult =
  | "opt_out"
  | "help"
  | "opt_in_again"
  | "join_requested"
  | "confirmed"
  | "stored"
  | "invalid";

export async function handleInbound(fromRaw: string, bodyRaw: string, source = "sms"): Promise<InboundResult> {
  const from = normalizePhone(fromRaw);
  if (!from) return "invalid";
  const body = (bodyRaw || "").trim();
  const word = body.toUpperCase().replace(/[^A-Z]/g, "");
  const sub = findByPhone(from);

  getDb()
    .insert(schema.messages)
    .values({
      phone: from,
      subscriberId: sub?.id ?? null,
      direction: "in",
      kind: "inbound",
      body,
      status: "received",
      createdAt: nowIso(),
      sentAt: nowIso(),
    })
    .run();

  if (STOP_WORDS.includes(word)) {
    await optOut(from, source, word);
    return "opt_out";
  }
  if (HELP_WORDS.includes(word)) {
    logConsent("help", from, sub?.id ?? null, { source, consentText: `Sent "${word}"` });
    await sendTransactional(from, COPY.helpReply(), sub?.id);
    return "help";
  }
  if (START_WORDS.includes(word)) {
    await optInAgain(from, source);
    return "opt_in_again";
  }
  if (joinKeywords().includes(word)) {
    await requestSignup({ phone: from, source: `keyword:${word}`, consentText: keywordConsentText() });
    return "join_requested";
  }
  if (CONFIRM_WORDS.includes(word) && sub?.status === "pending") {
    await confirmSubscriber(from, source);
    return "confirmed";
  }
  return "stored";
}
