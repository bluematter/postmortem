import { and, eq, lte } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { FlowKey, Subscriber } from "@/db/schema";
import { nowIso } from "./time";
import { enqueue, fillTemplate } from "./send";

const { flows, flowJobs, subscribers, checkouts } = schema;

export function getFlow(key: FlowKey) {
  return getDb().select().from(flows).where(eq(flows.key, key)).get();
}

function schedule(flow: FlowKey, subscriberId: number, delayMinutes: number, checkoutToken?: string) {
  return getDb()
    .insert(flowJobs)
    .values({
      flow,
      subscriberId,
      checkoutToken: checkoutToken ?? null,
      runAt: new Date(Date.now() + delayMinutes * 60_000).toISOString(),
      status: "pending",
      createdAt: nowIso(),
    })
    .returning()
    .get();
}

export function startWelcomeFlow(sub: Subscriber) {
  const f = getFlow("welcome");
  if (!f?.enabled) return null;
  return schedule("welcome", sub.id, f.delayMinutes);
}

export function startAbandonedCart(subscriberId: number, checkoutToken: string) {
  const f = getFlow("abandoned_cart");
  if (!f?.enabled) return null;
  const db = getDb();
  const existing = db
    .select()
    .from(flowJobs)
    .where(and(eq(flowJobs.checkoutToken, checkoutToken), eq(flowJobs.status, "pending")))
    .get();
  if (existing) return existing;
  return schedule("abandoned_cart", subscriberId, f.delayMinutes, checkoutToken);
}

export function cancelAbandonedCart(checkoutToken: string) {
  getDb()
    .update(flowJobs)
    .set({ status: "cancelled" })
    .where(and(eq(flowJobs.checkoutToken, checkoutToken), eq(flowJobs.status, "pending")))
    .run();
}

export function startPostPurchase(subscriberId: number) {
  const f = getFlow("post_purchase");
  if (!f?.enabled) return null;
  return schedule("post_purchase", subscriberId, f.delayMinutes);
}

// Subscribers whose last order is older than the winback delay and who have not had a winback since that order.
export function startWinbacks() {
  const f = getFlow("winback");
  if (!f?.enabled) return 0;
  const cutoff = new Date(Date.now() - f.delayMinutes * 60_000).toISOString();
  const due = getDb()
    .$client.prepare(
      `select s.id from subscribers s where s.status = 'subscribed' and s.last_order_at is not null and s.last_order_at < ?
       and not exists (select 1 from flow_jobs j where j.flow = 'winback' and j.subscriber_id = s.id and j.created_at > s.last_order_at)`,
    )
    .all(cutoff) as { id: number }[];
  for (const r of due) schedule("winback", r.id, 0);
  return due.length;
}

// Turns due flow jobs into queued messages. Compliance checks happen at dispatch.
export function processDueFlowJobs() {
  const db = getDb();
  const due = db
    .select()
    .from(flowJobs)
    .where(and(eq(flowJobs.status, "pending"), lte(flowJobs.runAt, nowIso())))
    .all();
  let queued = 0;
  for (const job of due) {
    db.update(flowJobs).set({ status: "done" }).where(eq(flowJobs.id, job.id)).run();
    const f = getFlow(job.flow);
    const sub = db.select().from(subscribers).where(eq(subscribers.id, job.subscriberId)).get();
    if (!f?.enabled || !sub) continue;
    let cartUrl = "";
    if (job.flow === "abandoned_cart" && job.checkoutToken) {
      const c = db.select().from(checkouts).where(eq(checkouts.token, job.checkoutToken)).get();
      if (!c || c.completedAt) continue;
      cartUrl = c.cartUrl ?? "";
    }
    enqueue({
      phone: sub.phone,
      subscriberId: sub.id,
      kind: "marketing",
      body: fillTemplate(f.body, { first_name: sub.firstName || "there", cart_url: cartUrl }),
      mediaUrl: f.mediaUrl,
      flowJobId: job.id,
    });
    queued++;
  }
  return queued;
}
