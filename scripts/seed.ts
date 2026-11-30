import "./env";
import { getDb, schema } from "@/db";
import { consentText } from "@/lib/flow-defaults";
import { createCampaign } from "@/lib/campaigns";

// Seeds a demo store: confirmed subscribers with consent records, a few orders, and a draft campaign.
// Safe to run more than once (skips existing rows).
const db = getDb();
const now = Date.now();
const iso = (daysAgo: number) => new Date(now - daysAgo * 86400_000).toISOString();

const people = [
  { phone: "+15555550101", firstName: "Ava", timezone: "America/New_York", lastOrderDays: 3 },
  { phone: "+15555550102", firstName: "Ben", timezone: "America/Chicago", lastOrderDays: 45 },
  { phone: "+15555550103", firstName: "Cleo", timezone: "America/Los_Angeles", lastOrderDays: null },
  { phone: "+15555550104", firstName: "Dev", timezone: "America/Denver", lastOrderDays: 10 },
];

for (const p of people) {
  const existing = db.select().from(schema.subscribers).all().find((s) => s.phone === p.phone);
  if (existing) continue;
  const sub = db
    .insert(schema.subscribers)
    .values({
      phone: p.phone,
      firstName: p.firstName,
      timezone: p.timezone,
      status: "subscribed",
      source: "form:popup",
      createdAt: iso(60),
      confirmedAt: iso(60),
      lastOrderAt: p.lastOrderDays == null ? null : iso(p.lastOrderDays),
    })
    .returning()
    .get();
  db.insert(schema.consentEvents)
    .values([
      { subscriberId: sub.id, phone: p.phone, type: "requested", source: "form:popup", consentText: consentText(), ip: "203.0.113.7", userAgent: "seed", createdAt: iso(60) },
      { subscriberId: sub.id, phone: p.phone, type: "confirmed", source: "sms:reply", consentText: "Replied Y to confirmation prompt", createdAt: iso(60) },
    ])
    .run();
  if (p.lastOrderDays != null) {
    const orderId = `seed-${p.phone.slice(-4)}`;
    db.insert(schema.orders)
      .values({ id: orderId, shop: "demo-store.myshopify.com", subscriberId: sub.id, phone: p.phone, total: 48, createdAt: iso(p.lastOrderDays) })
      .onConflictDoNothing()
      .run();
    db.insert(schema.orderItems)
      .values({ orderId, productId: p.firstName === "Ava" || p.firstName === "Dev" ? "1001" : "1002", title: p.firstName === "Ava" || p.firstName === "Dev" ? "Classic Hoodie" : "Canvas Tote" })
      .onConflictDoNothing()
      .run();
  }
}

if (!db.select().from(schema.campaigns).all().length) {
  createCampaign({
    name: "Hoodie restock",
    body: "Hey {{first_name}}, the Classic Hoodie is back in every size. yourstore.com/hoodie",
    segment: { type: "purchased", product: "hoodie" },
  });
  createCampaign({
    name: "We miss you",
    body: "{{first_name}}, it's been a while. Here's 10% off with code BACK10: yourstore.com",
    segment: { type: "no_order_days", days: 30 },
  });
}

console.log("Seeded:", db.select().from(schema.subscribers).all().length, "subscribers,", db.select().from(schema.campaigns).all().length, "campaigns");
