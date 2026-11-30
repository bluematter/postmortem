import { and, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";

const { subscribers, orders, orderItems } = schema;

export type Segment =
  | { type: "all" }
  | { type: "purchased"; product: string } // Shopify product id or part of the title
  | { type: "no_order_days"; days: number }; // last order older than N days, or never ordered

export function parseSegment(json: string): Segment {
  try {
    const s = JSON.parse(json);
    if (s?.type === "purchased" && typeof s.product === "string") return s;
    if (s?.type === "no_order_days" && Number(s.days) > 0) return { type: "no_order_days", days: Number(s.days) };
  } catch {}
  return { type: "all" };
}

export function describeSegment(s: Segment) {
  if (s.type === "purchased") return `Bought "${s.product}"`;
  if (s.type === "no_order_days") return `No order in ${s.days} days`;
  return "All subscribers";
}

export function resolveSegment(s: Segment) {
  const db = getDb();
  const subscribed = eq(subscribers.status, "subscribed");
  if (s.type === "purchased") {
    const needle = s.product.trim();
    const buyers = db
      .selectDistinct({ id: orders.subscriberId })
      .from(orders)
      .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
      .where(
        or(eq(orderItems.productId, needle), sql`lower(${orderItems.title}) like ${"%" + needle.toLowerCase() + "%"}`),
      )
      .all()
      .map((r) => r.id)
      .filter((id): id is number => id != null);
    if (!buyers.length) return [];
    return db.select().from(subscribers).where(and(subscribed, inArray(subscribers.id, buyers))).all();
  }
  if (s.type === "no_order_days") {
    const cutoff = new Date(Date.now() - s.days * 86400_000).toISOString();
    return db
      .select()
      .from(subscribers)
      .where(and(subscribed, or(isNull(subscribers.lastOrderAt), lt(subscribers.lastOrderAt, cutoff))))
      .all();
  }
  return db.select().from(subscribers).where(subscribed).all();
}
