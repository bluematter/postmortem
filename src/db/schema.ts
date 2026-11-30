import { sqliteTable, text, integer, real, primaryKey } from "drizzle-orm/sqlite-core";

export const subscribers = sqliteTable("subscribers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  phone: text("phone").notNull().unique(),
  email: text("email"),
  firstName: text("first_name"),
  timezone: text("timezone"),
  // pending: asked to join, has not confirmed. subscribed: confirmed. unsubscribed: opted out.
  status: text("status", { enum: ["pending", "subscribed", "unsubscribed"] }).notNull(),
  source: text("source").notNull(),
  shopifyCustomerId: text("shopify_customer_id"),
  lastOrderAt: text("last_order_at"),
  createdAt: text("created_at").notNull(),
  confirmedAt: text("confirmed_at"),
  unsubscribedAt: text("unsubscribed_at"),
});

// Append only. Never update or delete rows here.
export const consentEvents = sqliteTable("consent_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  subscriberId: integer("subscriber_id"),
  phone: text("phone").notNull(),
  type: text("type", { enum: ["requested", "confirmed", "opt_out", "opt_in_again", "help"] }).notNull(),
  source: text("source").notNull(),
  consentText: text("consent_text"),
  ip: text("ip"),
  userAgent: text("user_agent"),
  createdAt: text("created_at").notNull(),
});

export const suppressions = sqliteTable("suppressions", {
  phone: text("phone").primaryKey(),
  reason: text("reason").notNull(),
  createdAt: text("created_at").notNull(),
});

export const messages = sqliteTable("messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  subscriberId: integer("subscriber_id"),
  phone: text("phone").notNull(),
  direction: text("direction", { enum: ["out", "in"] }).notNull(),
  // marketing messages go through every compliance gate; transactional ones (opt-in confirmations,
  // STOP/HELP replies) skip the consent, quiet hours and frequency checks.
  kind: text("kind", { enum: ["marketing", "transactional", "inbound"] }).notNull(),
  body: text("body").notNull(),
  mediaUrl: text("media_url"),
  campaignId: integer("campaign_id"),
  flowJobId: integer("flow_job_id"),
  status: text("status", { enum: ["queued", "sent", "failed", "skipped", "received"] }).notNull(),
  skipReason: text("skip_reason"),
  provider: text("provider"),
  providerId: text("provider_id"),
  sendAfter: text("send_after"),
  createdAt: text("created_at").notNull(),
  sentAt: text("sent_at"),
});

export const campaigns = sqliteTable("campaigns", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  body: text("body").notNull(),
  mediaUrl: text("media_url"),
  // JSON: { type: "all" } | { type: "purchased", product: string } | { type: "no_order_days", days: number }
  segment: text("segment").notNull(),
  status: text("status", { enum: ["draft", "scheduled", "sending", "sent"] }).notNull(),
  scheduledAt: text("scheduled_at"),
  sentAt: text("sent_at"),
  createdAt: text("created_at").notNull(),
});

export const orders = sqliteTable("orders", {
  id: text("id").primaryKey(),
  shop: text("shop"),
  subscriberId: integer("subscriber_id"),
  phone: text("phone"),
  email: text("email"),
  checkoutToken: text("checkout_token"),
  total: real("total"),
  createdAt: text("created_at").notNull(),
});

export const orderItems = sqliteTable(
  "order_items",
  {
    orderId: text("order_id").notNull(),
    productId: text("product_id").notNull(),
    title: text("title"),
  },
  (t) => [primaryKey({ columns: [t.orderId, t.productId] })],
);

export const checkouts = sqliteTable("checkouts", {
  token: text("token").primaryKey(),
  shop: text("shop"),
  subscriberId: integer("subscriber_id"),
  phone: text("phone"),
  email: text("email"),
  firstName: text("first_name"),
  cartUrl: text("cart_url"),
  createdAt: text("created_at").notNull(),
  completedAt: text("completed_at"),
});

export const FLOW_KEYS = ["welcome", "abandoned_cart", "browse_abandon", "post_purchase", "winback"] as const;
export type FlowKey = (typeof FLOW_KEYS)[number];

export const flows = sqliteTable("flows", {
  key: text("key", { enum: FLOW_KEYS }).primaryKey(),
  enabled: integer("enabled", { mode: "boolean" }).notNull(),
  delayMinutes: integer("delay_minutes").notNull(),
  body: text("body").notNull(),
  mediaUrl: text("media_url"),
});

export const flowJobs = sqliteTable("flow_jobs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  flow: text("flow", { enum: FLOW_KEYS }).notNull(),
  subscriberId: integer("subscriber_id").notNull(),
  checkoutToken: text("checkout_token"),
  runAt: text("run_at").notNull(),
  status: text("status", { enum: ["pending", "done", "cancelled"] }).notNull(),
  createdAt: text("created_at").notNull(),
});

// One row per tracked link click. Filled by seed data today; the short link redirect is not wired yet.
export const clicks = sqliteTable("clicks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  messageId: integer("message_id").notNull(),
  subscriberId: integer("subscriber_id"),
  url: text("url"),
  createdAt: text("created_at").notNull(),
});

export const shops = sqliteTable("shops", {
  domain: text("domain").primaryKey(),
  accessToken: text("access_token"),
  scopes: text("scopes"),
  installedAt: text("installed_at").notNull(),
});

export const oauthStates = sqliteTable("oauth_states", {
  state: text("state").primaryKey(),
  shop: text("shop").notNull(),
  createdAt: text("created_at").notNull(),
});

export type Subscriber = typeof subscribers.$inferSelect;
export type Campaign = typeof campaigns.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type Flow = typeof flows.$inferSelect;
