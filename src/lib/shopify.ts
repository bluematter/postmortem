import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { config } from "./config";
import { normalizePhone } from "./phone";
import { nowIso } from "./time";
import { findByPhone } from "./subscribers";
import { cancelAbandonedCart, startAbandonedCart, startPostPurchase } from "./flows";

const { shops, oauthStates, checkouts, orders, orderItems, subscribers } = schema;

export const WEBHOOK_TOPICS = ["checkouts/create", "checkouts/update", "orders/create"];

export function isValidShopDomain(shop: string) {
  return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(shop);
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Webhook body HMAC (base64 of sha256 over the raw body).
export function verifyWebhook(rawBody: string, hmacHeader: string | null) {
  if (!config.shopify.apiSecret) return true; // local / dry run
  if (!hmacHeader) return false;
  const digest = crypto.createHmac("sha256", config.shopify.apiSecret).update(rawBody, "utf8").digest("base64");
  return safeEqual(digest, hmacHeader);
}

// OAuth query HMAC (hex of sha256 over sorted query params without hmac).
export function verifyOAuthQuery(params: URLSearchParams) {
  const hmac = params.get("hmac");
  if (!hmac || !config.shopify.apiSecret) return false;
  const message = [...params.entries()]
    .filter(([k]) => k !== "hmac" && k !== "signature")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
  const digest = crypto.createHmac("sha256", config.shopify.apiSecret).update(message).digest("hex");
  return safeEqual(digest, hmac);
}

export function buildInstallUrl(shop: string) {
  const state = crypto.randomBytes(16).toString("hex");
  getDb().insert(oauthStates).values({ state, shop, createdAt: nowIso() }).run();
  const q = new URLSearchParams({
    client_id: config.shopify.apiKey,
    scope: config.shopify.scopes,
    redirect_uri: `${config.appUrl}/api/shopify/callback`,
    state,
  });
  return `https://${shop}/admin/oauth/authorize?${q}`;
}

export async function completeInstall(params: URLSearchParams) {
  const shop = params.get("shop") || "";
  const code = params.get("code") || "";
  const state = params.get("state") || "";
  if (!isValidShopDomain(shop)) throw new Error("Invalid shop");
  if (!verifyOAuthQuery(params)) throw new Error("Bad HMAC");
  const db = getDb();
  const saved = db.select().from(oauthStates).where(eq(oauthStates.state, state)).get();
  if (!saved || saved.shop !== shop) throw new Error("Bad state");
  db.delete(oauthStates).where(eq(oauthStates.state, state)).run();

  const res = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: config.shopify.apiKey, client_secret: config.shopify.apiSecret, code }),
  });
  if (!res.ok) throw new Error(`Token exchange failed: ${res.status}`);
  const { access_token, scope } = (await res.json()) as { access_token: string; scope: string };
  db.insert(shops)
    .values({ domain: shop, accessToken: access_token, scopes: scope, installedAt: nowIso() })
    .onConflictDoUpdate({ target: shops.domain, set: { accessToken: access_token, scopes: scope } })
    .run();

  for (const topic of WEBHOOK_TOPICS) {
    await fetch(`https://${shop}/admin/api/${config.shopify.apiVersion}/webhooks.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": access_token },
      body: JSON.stringify({ webhook: { topic, address: `${config.appUrl}/api/shopify/webhooks`, format: "json" } }),
    });
  }
  return shop;
}

// Records a manual "connection" without OAuth so webhooks from a custom app can be accepted.
export function registerShopManually(shop: string) {
  getDb()
    .insert(shops)
    .values({ domain: shop, accessToken: null, scopes: null, installedAt: nowIso() })
    .onConflictDoNothing()
    .run();
}

type Address = { phone?: string | null; first_name?: string | null } | null | undefined;
type CheckoutPayload = {
  token: string;
  phone?: string | null;
  email?: string | null;
  abandoned_checkout_url?: string | null;
  completed_at?: string | null;
  shipping_address?: Address;
  billing_address?: Address;
  customer?: { phone?: string | null; first_name?: string | null } | null;
};
type OrderPayload = {
  id: number | string;
  phone?: string | null;
  email?: string | null;
  checkout_token?: string | null;
  total_price?: string;
  created_at?: string;
  customer?: { id?: number | string; phone?: string | null } | null;
  shipping_address?: Address;
  billing_address?: Address;
  line_items?: { product_id: number | string | null; title?: string }[];
};

function pickPhone(p: { phone?: string | null; customer?: { phone?: string | null } | null; shipping_address?: Address; billing_address?: Address }) {
  const raw = p.phone || p.customer?.phone || p.shipping_address?.phone || p.billing_address?.phone || "";
  return raw ? normalizePhone(raw) : null;
}

export function handleCheckout(shop: string, c: CheckoutPayload) {
  const phone = pickPhone(c);
  const sub = phone ? findByPhone(phone) : undefined;
  const firstName = c.customer?.first_name || c.shipping_address?.first_name || null;
  getDb()
    .insert(checkouts)
    .values({
      token: c.token,
      shop,
      phone,
      email: c.email ?? null,
      firstName,
      subscriberId: sub?.id ?? null,
      cartUrl: c.abandoned_checkout_url ?? null,
      createdAt: nowIso(),
      completedAt: c.completed_at ?? null,
    })
    .onConflictDoUpdate({
      target: checkouts.token,
      set: { phone, subscriberId: sub?.id ?? null, cartUrl: c.abandoned_checkout_url ?? null, completedAt: c.completed_at ?? null },
    })
    .run();
  if (c.completed_at) {
    cancelAbandonedCart(c.token);
    return "completed";
  }
  if (sub?.status === "subscribed") {
    startAbandonedCart(sub.id, c.token);
    return "abandoned_cart_scheduled";
  }
  return "recorded";
}

export function handleOrder(shop: string, o: OrderPayload) {
  const db = getDb();
  const phone = pickPhone(o);
  const sub = phone ? findByPhone(phone) : undefined;
  const createdAt = o.created_at ? new Date(o.created_at).toISOString() : nowIso();
  db.insert(orders)
    .values({
      id: String(o.id),
      shop,
      subscriberId: sub?.id ?? null,
      phone,
      email: o.email ?? null,
      checkoutToken: o.checkout_token ?? null,
      total: o.total_price ? Number(o.total_price) : null,
      createdAt,
    })
    .onConflictDoNothing()
    .run();
  for (const li of o.line_items ?? []) {
    if (li.product_id == null) continue;
    db.insert(orderItems)
      .values({ orderId: String(o.id), productId: String(li.product_id), title: li.title ?? null })
      .onConflictDoNothing()
      .run();
  }
  if (sub && (!sub.lastOrderAt || sub.lastOrderAt < createdAt)) {
    db.update(subscribers).set({ lastOrderAt: createdAt }).where(eq(subscribers.id, sub.id)).run();
  }
  if (sub?.status === "subscribed") startPostPurchase(sub.id);
  if (o.checkout_token) {
    db.update(checkouts).set({ completedAt: createdAt }).where(eq(checkouts.token, o.checkout_token)).run();
    cancelAbandonedCart(o.checkout_token);
  }
  return sub ? "attributed" : "recorded";
}
