import { and, eq, gte, lte, or, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { config } from "./config";
import { inQuietHours, nextAllowedTime, nowIso } from "./time";
import { getProvider } from "./sms/provider";
import { COPY } from "./flow-defaults";

const { messages, subscribers, suppressions } = schema;

export function isSuppressed(phone: string) {
  return !!getDb().select().from(suppressions).where(eq(suppressions.phone, phone)).get();
}

function marketingSentInWindow(phone: string) {
  const since = new Date(Date.now() - config.freqCapDays * 86400_000).toISOString();
  const row = getDb()
    .select({ n: sql<number>`count(*)` })
    .from(messages)
    .where(
      and(
        eq(messages.phone, phone),
        eq(messages.kind, "marketing"),
        eq(messages.status, "sent"),
        gte(messages.sentAt, since),
      ),
    )
    .get();
  return row?.n ?? 0;
}

export function withOptOutFooter(body: string) {
  return /\bstop\b/i.test(body) ? body : `${body}\n${COPY.optOutFooter}`;
}

export function fillTemplate(body: string, vars: Record<string, string | null | undefined>) {
  return body.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => (vars[k] ?? "").toString()).replace(/ {2,}/g, " ");
}

type Enqueue = {
  phone: string;
  subscriberId?: number | null;
  body: string;
  mediaUrl?: string | null;
  kind: "marketing" | "transactional";
  campaignId?: number;
  flowJobId?: number;
  sendAfter?: string;
};

export function enqueue(m: Enqueue) {
  return getDb()
    .insert(messages)
    .values({
      phone: m.phone,
      subscriberId: m.subscriberId ?? null,
      direction: "out",
      kind: m.kind,
      body: m.body,
      mediaUrl: m.mediaUrl ?? null,
      campaignId: m.campaignId ?? null,
      flowJobId: m.flowJobId ?? null,
      status: "queued",
      sendAfter: m.sendAfter ?? nowIso(),
      createdAt: nowIso(),
    })
    .returning()
    .get();
}

// Every marketing message passes these checks at the moment it would go out, not when it was queued,
// so an opt-out between scheduling and sending is always honored.
type Gate = { action: "send" } | { action: "skip"; reason: string } | { action: "defer"; until: string };

function gate(msg: typeof messages.$inferSelect): Gate {
  if (isSuppressed(msg.phone)) {
    // Transactional replies to STOP itself are allowed once, before the number is suppressed.
    return { action: "skip", reason: "suppressed" };
  }
  if (msg.kind !== "marketing") return { action: "send" };

  const sub = msg.subscriberId
    ? getDb().select().from(subscribers).where(eq(subscribers.id, msg.subscriberId)).get()
    : getDb().select().from(subscribers).where(eq(subscribers.phone, msg.phone)).get();
  if (!sub || sub.status !== "subscribed") return { action: "skip", reason: "no_consent" };

  const tz = sub.timezone || config.defaultTimezone;
  const now = new Date();
  if (inQuietHours(now, tz)) return { action: "defer", until: nextAllowedTime(now, tz).toISOString() };

  if (marketingSentInWindow(msg.phone) >= config.freqCapCount) return { action: "skip", reason: "frequency_cap" };
  return { action: "send" };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function dispatchQueue(limit = 500) {
  const db = getDb();
  const provider = getProvider();
  const due = db
    .select()
    .from(messages)
    .where(and(eq(messages.status, "queued"), or(isNull(messages.sendAfter), lte(messages.sendAfter, nowIso()))))
    .orderBy(messages.id)
    .limit(limit)
    .all();

  const result = { sent: 0, skipped: 0, deferred: 0, failed: 0 };
  const gapMs = config.sendRatePerSecond > 0 ? Math.ceil(1000 / config.sendRatePerSecond) : 0;
  let lastSend = 0;

  for (const msg of due) {
    const g = gate(msg);
    if (g.action === "skip") {
      db.update(messages).set({ status: "skipped", skipReason: g.reason }).where(eq(messages.id, msg.id)).run();
      result.skipped++;
      continue;
    }
    if (g.action === "defer") {
      db.update(messages).set({ sendAfter: g.until }).where(eq(messages.id, msg.id)).run();
      result.deferred++;
      continue;
    }
    // Per-number pacing for the sending number. Dry run does not need to wait.
    if (provider.name !== "dryrun" && gapMs) {
      const wait = lastSend + gapMs - Date.now();
      if (wait > 0) await sleep(wait);
    }
    lastSend = Date.now();
    const body = msg.kind === "marketing" ? withOptOutFooter(msg.body) : msg.body;
    const r = await provider.send({ to: msg.phone, body, mediaUrl: msg.mediaUrl });
    if (r.ok) {
      db.update(messages)
        .set({ status: "sent", body, provider: provider.name, providerId: r.providerId, sentAt: nowIso() })
        .where(eq(messages.id, msg.id))
        .run();
      result.sent++;
    } else {
      db.update(messages)
        .set({ status: "failed", skipReason: r.error, provider: provider.name })
        .where(eq(messages.id, msg.id))
        .run();
      result.failed++;
    }
  }
  return result;
}

// Immediate transactional reply (opt-in prompt, STOP/HELP confirmations).
export async function sendTransactional(phone: string, body: string, subscriberId?: number | null) {
  const row = enqueue({ phone, body, kind: "transactional", subscriberId });
  const provider = getProvider();
  const r = await provider.send({ to: phone, body });
  getDb()
    .update(messages)
    .set(
      r.ok
        ? { status: "sent", provider: provider.name, providerId: r.providerId, sentAt: nowIso() }
        : { status: "failed", provider: provider.name, skipReason: r.error },
    )
    .where(eq(messages.id, row.id))
    .run();
  return r;
}
