import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { normalizePhone } from "./phone";
import { nowIso } from "./time";
import { COPY, consentText } from "./flow-defaults";
import { sendTransactional } from "./send";
import { startWelcomeFlow } from "./flows";

const { subscribers, consentEvents, suppressions } = schema;

type ConsentMeta = { source: string; consentText?: string | null; ip?: string | null; userAgent?: string | null };

export function logConsent(
  type: (typeof consentEvents.$inferInsert)["type"],
  phone: string,
  subscriberId: number | null,
  meta: ConsentMeta,
) {
  getDb()
    .insert(consentEvents)
    .values({
      type,
      phone,
      subscriberId,
      source: meta.source,
      consentText: meta.consentText ?? null,
      ip: meta.ip ?? null,
      userAgent: meta.userAgent ?? null,
      createdAt: nowIso(),
    })
    .run();
}

export function findByPhone(phone: string) {
  return getDb().select().from(subscribers).where(eq(subscribers.phone, phone)).get();
}

export type SignupInput = {
  phone: string;
  email?: string | null;
  firstName?: string | null;
  timezone?: string | null;
  source: string; // "form:popup", "keyword:JOIN", "admin", "checkout" ...
  consentText?: string;
  ip?: string | null;
  userAgent?: string | null;
};

// Step 1 of double opt-in: record the request with the exact consent text, then text a confirmation prompt.
export async function requestSignup(input: SignupInput) {
  const phone = normalizePhone(input.phone);
  if (!phone) return { ok: false as const, error: "Invalid phone number" };
  const db = getDb();
  const text = input.consentText ?? consentText();

  let sub = findByPhone(phone);
  if (sub?.status === "subscribed") return { ok: true as const, subscriber: sub, alreadySubscribed: true };

  if (!sub) {
    sub = db
      .insert(subscribers)
      .values({
        phone,
        email: input.email || null,
        firstName: input.firstName || null,
        timezone: input.timezone || null,
        status: "pending",
        source: input.source,
        createdAt: nowIso(),
      })
      .returning()
      .get();
  } else {
    sub = db
      .update(subscribers)
      .set({
        status: "pending",
        email: input.email || sub.email,
        firstName: input.firstName || sub.firstName,
        timezone: input.timezone || sub.timezone,
      })
      .where(eq(subscribers.id, sub.id))
      .returning()
      .get();
  }

  logConsent("requested", phone, sub.id, { ...input, consentText: text });
  // A new explicit signup lifts an old suppression; the confirmation reply is still required.
  db.delete(suppressions).where(eq(suppressions.phone, phone)).run();
  await sendTransactional(phone, COPY.confirmPrompt(), sub.id);
  return { ok: true as const, subscriber: sub, alreadySubscribed: false };
}

// Step 2: the subscriber replied Y.
export async function confirmSubscriber(phone: string, source = "sms:reply") {
  const sub = findByPhone(phone);
  if (!sub || sub.status !== "pending") return null;
  const updated = getDb()
    .update(subscribers)
    .set({ status: "subscribed", confirmedAt: nowIso() })
    .where(eq(subscribers.id, sub.id))
    .returning()
    .get();
  logConsent("confirmed", phone, sub.id, { source, consentText: "Replied Y to confirmation prompt" });
  startWelcomeFlow(updated);
  return updated;
}

export async function optOut(phone: string, source: string, keyword: string) {
  const db = getDb();
  const sub = findByPhone(phone);
  if (sub) {
    db.update(subscribers).set({ status: "unsubscribed", unsubscribedAt: nowIso() }).where(eq(subscribers.id, sub.id)).run();
  }
  logConsent("opt_out", phone, sub?.id ?? null, { source, consentText: `Sent "${keyword}"` });
  // One confirmation reply is allowed by carrier rules; send it before suppressing.
  await sendTransactional(phone, COPY.stopReply(), sub?.id);
  db.insert(suppressions)
    .values({ phone, reason: `opt_out:${keyword}`, createdAt: nowIso() })
    .onConflictDoNothing()
    .run();
  return sub;
}

export async function optInAgain(phone: string, source: string) {
  const db = getDb();
  db.delete(suppressions).where(eq(suppressions.phone, phone)).run();
  let sub = findByPhone(phone);
  if (sub) {
    sub = db
      .update(subscribers)
      .set({ status: "subscribed", unsubscribedAt: null, confirmedAt: nowIso() })
      .where(eq(subscribers.id, sub.id))
      .returning()
      .get();
  }
  logConsent("opt_in_again", phone, sub?.id ?? null, { source, consentText: 'Sent "START"' });
  await sendTransactional(phone, COPY.rejoinReply(), sub?.id);
  return sub;
}
