import { and, eq, lte, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { nowIso } from "./time";
import { enqueue, fillTemplate } from "./send";
import { parseSegment, resolveSegment, type Segment } from "./segments";

const { campaigns, messages } = schema;

export function createCampaign(input: {
  name: string;
  body: string;
  mediaUrl?: string | null;
  segment: Segment;
  scheduledAt?: string | null;
}) {
  return getDb()
    .insert(campaigns)
    .values({
      name: input.name,
      body: input.body,
      mediaUrl: input.mediaUrl || null,
      segment: JSON.stringify(input.segment),
      status: input.scheduledAt ? "scheduled" : "draft",
      scheduledAt: input.scheduledAt || null,
      createdAt: nowIso(),
    })
    .returning()
    .get();
}

// Queues one message per recipient. The dispatcher applies consent, suppression,
// quiet hours and frequency cap per message when it actually sends.
export function launchCampaign(id: number) {
  const db = getDb();
  const c = db.select().from(campaigns).where(eq(campaigns.id, id)).get();
  if (!c || c.status === "sending" || c.status === "sent") return 0;
  db.update(campaigns).set({ status: "sending" }).where(eq(campaigns.id, id)).run();
  const recipients = resolveSegment(parseSegment(c.segment));
  // {{cart_url}} in a campaign: the person's latest open checkout, or the store when they have none.
  const shop = db.select().from(schema.shops).get();
  const openCart = db.$client.prepare(
    "select cart_url from checkouts where subscriber_id = ? and completed_at is null and cart_url is not null order by created_at desc limit 1",
  );
  for (const sub of recipients) {
    const cart = (openCart.get(sub.id) as { cart_url: string } | undefined)?.cart_url ?? (shop ? `https://${shop.domain}` : "");
    enqueue({
      phone: sub.phone,
      subscriberId: sub.id,
      kind: "marketing",
      body: fillTemplate(c.body, { first_name: sub.firstName || "there", cart_url: cart }),
      mediaUrl: c.mediaUrl,
      campaignId: c.id,
    });
  }
  db.update(campaigns).set({ status: "sent", sentAt: nowIso() }).where(eq(campaigns.id, id)).run();
  return recipients.length;
}

export function launchDueCampaigns() {
  const due = getDb()
    .select()
    .from(campaigns)
    .where(and(eq(campaigns.status, "scheduled"), lte(campaigns.scheduledAt, nowIso())))
    .all();
  return due.reduce((n, c) => n + launchCampaign(c.id), 0);
}

export function campaignStats(id: number) {
  const rows = getDb()
    .select({ status: messages.status, reason: messages.skipReason, n: sql<number>`count(*)` })
    .from(messages)
    .where(eq(messages.campaignId, id))
    .groupBy(messages.status, messages.skipReason)
    .all();
  return rows;
}
