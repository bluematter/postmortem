"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getDb, schema } from "@/db";
import { requestSignup } from "@/lib/subscribers";
import { handleInbound } from "@/lib/inbound";
import { createCampaign, launchCampaign } from "@/lib/campaigns";
import { tick } from "@/lib/scheduler";
import type { Segment } from "@/lib/segments";
import { isValidShopDomain, registerShopManually } from "@/lib/shopify";
import { FLOW_KEYS, type FlowKey } from "@/db/schema";
import { FLOW_META } from "@/lib/flow-meta";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function addSubscriberAction(f: FormData) {
  const h = await headers();
  await requestSignup({
    phone: str(f, "phone"),
    firstName: str(f, "firstName"),
    email: str(f, "email"),
    timezone: str(f, "timezone"),
    source: "admin:manual",
    ip: h.get("x-forwarded-for"),
    userAgent: h.get("user-agent"),
  });
  revalidatePath("/subscribers");
}

export async function simulateInboundAction(f: FormData) {
  await handleInbound(str(f, "from"), str(f, "body"), "sms:simulated");
  await tick();
  revalidatePath("/", "layout");
}

export async function tickAction() {
  await tick();
  revalidatePath("/", "layout");
}

function segmentFrom(f: FormData): Segment {
  const type = str(f, "segmentType");
  if (type === "purchased") return { type, product: str(f, "product") };
  if (type === "no_order_days") return { type, days: Number(str(f, "days")) || 30 };
  return { type: "all" };
}

export async function createCampaignAction(f: FormData) {
  const scheduled = str(f, "scheduledAt");
  const c = createCampaign({
    name: str(f, "name") || "Untitled",
    body: str(f, "body"),
    mediaUrl: str(f, "mediaUrl") || null,
    segment: segmentFrom(f),
    scheduledAt: scheduled ? new Date(scheduled).toISOString() : null,
  });
  redirect(`/campaigns/${c.id}`);
}

export async function sendCampaignNowAction(f: FormData) {
  const id = Number(str(f, "id"));
  launchCampaign(id);
  await tick();
  revalidatePath(`/campaigns/${id}`);
}

const wired = (key: FlowKey) => FLOW_META[key]?.wired;

export async function updateFlowAction(f: FormData) {
  const key = str(f, "key") as FlowKey;
  if (!FLOW_KEYS.includes(key)) return;
  getDb()
    .update(schema.flows)
    .set({
      enabled: f.get("enabled") === "on" && wired(key),
      delayMinutes: Math.max(0, Number(str(f, "delayMinutes")) || 0),
      body: str(f, "body"),
      mediaUrl: str(f, "mediaUrl") || null,
    })
    .where(eq(schema.flows.key, key))
    .run();
  revalidatePath("/flows", "layout");
}

export async function toggleFlowAction(f: FormData) {
  const key = str(f, "key") as FlowKey;
  if (!FLOW_KEYS.includes(key) || !wired(key)) return;
  const db = getDb();
  const row = db.select().from(schema.flows).where(eq(schema.flows.key, key)).get();
  if (!row) return;
  db.update(schema.flows).set({ enabled: !row.enabled }).where(eq(schema.flows.key, key)).run();
  revalidatePath("/", "layout");
}

export async function connectShopAction(f: FormData) {
  const shop = str(f, "shop").toLowerCase();
  if (!isValidShopDomain(shop)) return;
  registerShopManually(shop);
  revalidatePath("/settings");
}
