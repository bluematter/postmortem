import { and, eq, lte } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { Subscriber } from "@/db/schema";
import { nowIso } from "./time";
import { enqueue, fillTemplate } from "./send";

const { flows, flowJobs, subscribers, checkouts } = schema;

export function getFlow(key: "welcome" | "abandoned_cart") {
  return getDb().select().from(flows).where(eq(flows.key, key)).get();
}

function schedule(flow: "welcome" | "abandoned_cart", subscriberId: number, delayMinutes: number, checkoutToken?: string) {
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
