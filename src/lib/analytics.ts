import { getDb } from "@/db";
import type { FlowKey } from "@/db/schema";

// An order counts as SMS revenue when the buyer got a marketing text in the 5 days before it.
// The last text before the order gets the credit.
export const ATTRIBUTION_DAYS = 5;
const DAY = 86400_000;

type Attributed = { id: string; total: number; createdAt: string; campaignId: number | null; flow: FlowKey | null };

const q = <T,>(sql: string, ...args: unknown[]) => getDb().$client.prepare(sql).all(...args) as T[];
const one = <T,>(sql: string, ...args: unknown[]) => getDb().$client.prepare(sql).get(...args) as T;

export function attributedOrders(sinceIso: string): Attributed[] {
  return q<Attributed>(
    `select a.id, a.total, a.created_at createdAt, m.campaign_id campaignId, j.flow flow from (
       select o.id, o.total, o.created_at, (
         select m.id from messages m
         where m.subscriber_id = o.subscriber_id and m.direction = 'out' and m.kind = 'marketing' and m.status = 'sent'
           and m.sent_at <= o.created_at and m.sent_at >= strftime('%Y-%m-%dT%H:%M:%fZ', o.created_at, '-${ATTRIBUTION_DAYS} days')
         order by m.sent_at desc limit 1) mid
       from orders o where o.subscriber_id is not null and o.created_at >= ?) a
     join messages m on m.id = a.mid
     left join flow_jobs j on j.id = m.flow_job_id`,
    sinceIso,
  );
}

const dayKey = (iso: string) => iso.slice(0, 10);
export function dayKeys(days: number, end = Date.now()) {
  const out: string[] = [];
  for (let i = days - 1; i >= 0; i--) out.push(new Date(end - i * DAY).toISOString().slice(0, 10));
  return out;
}

const pct = (a: number, b: number) => (b ? a / b : 0);
const change = (cur: number, prev: number) => (prev ? (cur - prev) / prev : 0);

export function dashboard() {
  const now = Date.now();
  const since90 = new Date(now - 90 * DAY).toISOString();
  const since30 = new Date(now - 30 * DAY).toISOString();
  const since60 = new Date(now - 60 * DAY).toISOString();
  const orders = attributedOrders(new Date(now - 95 * DAY).toISOString());
  const keys90 = dayKeys(90, now);

  const byDay = new Map<string, { flows: number; campaigns: number }>(keys90.map((k) => [k, { flows: 0, campaigns: 0 }]));
  let rev30 = 0;
  let revPrev = 0;
  for (const o of orders) {
    const d = byDay.get(dayKey(o.createdAt));
    if (d) d[o.flow ? "flows" : "campaigns"] += o.total;
    if (o.createdAt >= since30) rev30 += o.total;
    else if (o.createdAt >= since60) revPrev += o.total;
  }
  const revenueSeries = keys90.map((k) => ({ day: k, ...byDay.get(k)! }));

  const daily = (sql: string, days: number) => {
    const rows = new Map(q<{ d: string; n: number }>(sql, new Date(now - days * DAY).toISOString()).map((r) => [r.d, r.n]));
    return dayKeys(days, now).map((k) => rows.get(k) ?? 0);
  };
  const sentDaily = daily(`select substr(sent_at,1,10) d, count(*) n from messages where kind='marketing' and status='sent' and sent_at >= ? group by d`, 60);
  const clickDaily = daily(`select substr(created_at,1,10) d, count(*) n from clicks where created_at >= ? group by d`, 60);
  const optDaily = daily(`select substr(created_at,1,10) d, count(*) n from consent_events where type='opt_out' and created_at >= ? group by d`, 60);
  const joinDaily = daily(`select substr(confirmed_at,1,10) d, count(*) n from subscribers where confirmed_at >= ? group by d`, 90);
  const leaveDaily = daily(`select substr(unsubscribed_at,1,10) d, count(*) n from subscribers where unsubscribed_at >= ? group by d`, 90);
  const sum = (a: number[]) => a.reduce((s, x) => s + x, 0);
  const last30 = (a: number[]) => a.slice(-30);
  const prev30 = (a: number[]) => a.slice(-60, -30);

  const sent30 = sum(last30(sentDaily));
  const sentPrev = sum(prev30(sentDaily));
  const ctr30 = pct(sum(last30(clickDaily)), sent30);
  const ctrPrev = pct(sum(prev30(clickDaily)), sentPrev);
  const opt30 = pct(sum(last30(optDaily)), sent30);
  const optPrev = pct(sum(prev30(optDaily)), sentPrev);

  const subscribed = one<{ n: number }>(`select count(*) n from subscribers where status='subscribed'`).n;
  const net30 = sum(joinDaily.slice(-30)) - sum(leaveDaily.slice(-30));
  const netPrev = sum(joinDaily.slice(-60, -30)) - sum(leaveDaily.slice(-60, -30));
  // cumulative subscribed count, walked back from today
  const growth: number[] = [];
  let c = subscribed;
  for (let i = 89; i >= 0; i--) {
    growth.unshift(c);
    c -= joinDaily[i] - leaveDaily[i];
  }
  const sourceRows = q<{ source: string; n: number }>(
    `select source, count(*) n from subscribers where confirmed_at >= ? group by source order by n desc`,
    since30,
  );

  const rev7 = revenueSeries.slice(-30).map((d) => d.flows + d.campaigns);

  return {
    kpis: {
      revenue: { value: rev30, delta: change(rev30, revPrev), spark: rev7 },
      subscribers: { value: subscribed, delta: change(net30, netPrev), net: net30, spark: growth.slice(-30) },
      ctr: { value: ctr30, delta: ctr30 - ctrPrev, spark: last30(clickDaily).map((x, i) => pct(x, last30(sentDaily)[i])) },
      optOut: { value: opt30, delta: opt30 - optPrev, spark: last30(optDaily) },
    },
    revenueSeries,
    revenue90: orders.filter((o) => o.createdAt >= since90).reduce((s, o) => s + o.total, 0),
    growth,
    joined30: sum(joinDaily.slice(-30)),
    left30: sum(leaveDaily.slice(-30)),
    sources: sourceRows,
    sent30,
    orders,
  };
}

export type CampaignRow = {
  id: number;
  name: string;
  status: string;
  segment: string;
  sentAt: string | null;
  scheduledAt: string | null;
  createdAt: string;
  sent: number;
  clicks: number;
  revenue: number;
  orders: number;
  optOuts: number;
};

export function campaignRows(limit = 100, orders?: Attributed[]): CampaignRow[] {
  const rows = q<Omit<CampaignRow, "revenue" | "orders" | "optOuts">>(
    `select c.id, c.name, c.status, c.segment, c.sent_at sentAt, c.scheduled_at scheduledAt, c.created_at createdAt,
       (select count(*) from messages m where m.campaign_id = c.id and m.status = 'sent') sent,
       (select count(*) from clicks k join messages m on m.id = k.message_id where m.campaign_id = c.id) clicks
     from campaigns c order by coalesce(c.sent_at, c.scheduled_at, c.created_at) desc limit ?`,
    limit,
  );
  const att = orders ?? attributedOrders(new Date(Date.now() - 400 * DAY).toISOString());
  const rev = new Map<number, { r: number; n: number }>();
  for (const o of att) {
    if (o.campaignId == null) continue;
    const e = rev.get(o.campaignId) ?? { r: 0, n: 0 };
    e.r += o.total;
    e.n++;
    rev.set(o.campaignId, e);
  }
  const opt = q<{ campaignId: number; n: number }>(
    `select m.campaign_id campaignId, count(*) n from consent_events e
     join messages m on m.subscriber_id = e.subscriber_id and m.campaign_id is not null and m.status = 'sent'
       and e.created_at >= m.sent_at and e.created_at <= strftime('%Y-%m-%dT%H:%M:%fZ', m.sent_at, '+2 days')
     where e.type = 'opt_out' group by m.campaign_id`,
  );
  const optMap = new Map(opt.map((r) => [r.campaignId, r.n]));
  return rows.map((r) => ({ ...r, revenue: rev.get(r.id)?.r ?? 0, orders: rev.get(r.id)?.n ?? 0, optOuts: optMap.get(r.id) ?? 0 }));
}

export type FlowStats = { key: FlowKey; sent30: number; clicks30: number; revenue30: number; orders30: number; spark: number[]; pending: number };

export function flowStats(orders?: Attributed[]): Record<string, FlowStats> {
  const now = Date.now();
  const since30 = new Date(now - 30 * DAY).toISOString();
  const att = orders ?? attributedOrders(since30);
  const keys = dayKeys(30, now);
  const out: Record<string, FlowStats> = {};
  const get = (k: string) =>
    (out[k] ??= { key: k as FlowKey, sent30: 0, clicks30: 0, revenue30: 0, orders30: 0, spark: keys.map(() => 0), pending: 0 });
  for (const r of q<{ flow: string; sent: number; clicks: number }>(
    `select j.flow, count(distinct m.id) sent, count(k.id) clicks from messages m join flow_jobs j on j.id = m.flow_job_id
     left join clicks k on k.message_id = m.id where m.status = 'sent' and m.sent_at >= ? group by j.flow`,
    since30,
  )) {
    get(r.flow).sent30 = r.sent;
    get(r.flow).clicks30 = r.clicks;
  }
  for (const r of q<{ flow: string; n: number }>(`select flow, count(*) n from flow_jobs where status = 'pending' group by flow`)) get(r.flow).pending = r.n;
  for (const o of att) {
    if (!o.flow || o.createdAt < since30) continue;
    const f = get(o.flow);
    f.revenue30 += o.total;
    f.orders30++;
    const i = keys.indexOf(dayKey(o.createdAt));
    if (i >= 0) f.spark[i] += o.total;
  }
  return out;
}

export function complianceStats() {
  const since30 = new Date(Date.now() - 30 * DAY).toISOString();
  return one<{ stops: number; helps: number; quiet: number; capped: number; consent: number; suppressed: number }>(
    `select
      (select count(*) from consent_events where type = 'opt_out' and created_at >= @since) stops,
      (select count(*) from consent_events where type = 'help' and created_at >= @since) helps,
      (select count(*) from messages where kind = 'marketing' and created_at >= @since and send_after > strftime('%Y-%m-%dT%H:%M:%fZ', created_at, '+30 minutes')) quiet,
      (select count(*) from messages where skip_reason = 'frequency_cap' and created_at >= @since) capped,
      (select count(*) from consent_events) consent,
      (select count(*) from suppressions) suppressed`,
    { since: since30 },
  );
}

export function topProducts(limit = 8) {
  return q<{ title: string; buyers: number }>(
    `select i.title, count(distinct s.id) buyers from order_items i join orders o on o.id = i.order_id
     join subscribers s on s.id = o.subscriber_id and s.status = 'subscribed'
     group by i.title order by buyers desc limit ?`,
    limit,
  );
}

export function noOrderCount(days: number) {
  const cutoff = new Date(Date.now() - days * DAY).toISOString();
  return one<{ n: number }>(
    `select count(*) n from subscribers where status = 'subscribed' and (last_order_at is null or last_order_at < ?)`,
    cutoff,
  ).n;
}
