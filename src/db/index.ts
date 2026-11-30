import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";
import { config } from "@/lib/config";
import { DEFAULT_FLOWS } from "@/lib/flow-defaults";

// Kept in sync with schema.ts by hand. CREATE IF NOT EXISTS keeps startup idempotent.
const DDL = `
CREATE TABLE IF NOT EXISTS subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT NOT NULL UNIQUE,
  email TEXT,
  first_name TEXT,
  timezone TEXT,
  status TEXT NOT NULL,
  source TEXT NOT NULL,
  shopify_customer_id TEXT,
  last_order_at TEXT,
  created_at TEXT NOT NULL,
  confirmed_at TEXT,
  unsubscribed_at TEXT
);
CREATE TABLE IF NOT EXISTS consent_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subscriber_id INTEGER,
  phone TEXT NOT NULL,
  type TEXT NOT NULL,
  source TEXT NOT NULL,
  consent_text TEXT,
  ip TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS suppressions (
  phone TEXT PRIMARY KEY,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subscriber_id INTEGER,
  phone TEXT NOT NULL,
  direction TEXT NOT NULL,
  kind TEXT NOT NULL,
  body TEXT NOT NULL,
  media_url TEXT,
  campaign_id INTEGER,
  flow_job_id INTEGER,
  status TEXT NOT NULL,
  skip_reason TEXT,
  provider TEXT,
  provider_id TEXT,
  send_after TEXT,
  created_at TEXT NOT NULL,
  sent_at TEXT
);
CREATE INDEX IF NOT EXISTS messages_queue ON messages(status, send_after);
CREATE INDEX IF NOT EXISTS messages_phone ON messages(phone, sent_at);
CREATE INDEX IF NOT EXISTS messages_sub ON messages(subscriber_id, sent_at);
CREATE INDEX IF NOT EXISTS messages_campaign ON messages(campaign_id);
CREATE TABLE IF NOT EXISTS clicks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id INTEGER NOT NULL,
  subscriber_id INTEGER,
  url TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS clicks_message ON clicks(message_id);
CREATE TABLE IF NOT EXISTS campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  body TEXT NOT NULL,
  media_url TEXT,
  segment TEXT NOT NULL,
  status TEXT NOT NULL,
  scheduled_at TEXT,
  sent_at TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  shop TEXT,
  subscriber_id INTEGER,
  phone TEXT,
  email TEXT,
  checkout_token TEXT,
  total REAL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS orders_sub ON orders(subscriber_id, created_at);
CREATE TABLE IF NOT EXISTS order_items (
  order_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  title TEXT,
  PRIMARY KEY (order_id, product_id)
);
CREATE TABLE IF NOT EXISTS checkouts (
  token TEXT PRIMARY KEY,
  shop TEXT,
  subscriber_id INTEGER,
  phone TEXT,
  email TEXT,
  first_name TEXT,
  cart_url TEXT,
  created_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE TABLE IF NOT EXISTS flows (
  key TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL,
  delay_minutes INTEGER NOT NULL,
  body TEXT NOT NULL,
  media_url TEXT
);
CREATE TABLE IF NOT EXISTS flow_jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  flow TEXT NOT NULL,
  subscriber_id INTEGER NOT NULL,
  checkout_token TEXT,
  run_at TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS shops (
  domain TEXT PRIMARY KEY,
  access_token TEXT,
  scopes TEXT,
  installed_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS oauth_states (
  state TEXT PRIMARY KEY,
  shop TEXT NOT NULL,
  created_at TEXT NOT NULL
);
`;

type DB = BetterSQLite3Database<typeof schema> & { $client: Database.Database };
const g = globalThis as unknown as { __smsDb?: DB };

export function getDb(): DB {
  if (g.__smsDb) return g.__smsDb;
  const file = path.resolve(config.dbPath);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.exec(DDL);
  const insertFlow = sqlite.prepare(
    "INSERT OR IGNORE INTO flows (key, enabled, delay_minutes, body, media_url) VALUES (?, ?, ?, ?, NULL)",
  );
  for (const f of DEFAULT_FLOWS) insertFlow.run(f.key, f.enabled ? 1 : 0, f.delayMinutes, f.body);
  g.__smsDb = drizzle(sqlite, { schema }) as DB;
  return g.__smsDb;
}

export { schema };
