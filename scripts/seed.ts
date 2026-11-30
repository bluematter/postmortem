import "./env";

// Seeds a realistic demo store: Northbound Coffee Co., a few thousand subscribers with consent records,
// 90 days of campaigns, flow sends, clicks, orders, opt-outs and STOP/HELP traffic.
// Everything is fictional (555-01xx numbers, documentation IP ranges). Nothing is sent.
// Refuses to touch a database that already has subscribers unless you pass --reset.
process.env.STORE_NAME ||= "Northbound Coffee Co.";

async function main() {
  const { getDb } = await import("@/db");
  const { consentText, keywordConsentText, COPY } = await import("@/lib/flow-defaults");
  const { joinKeywords } = await import("@/lib/inbound");
  const { nextAllowedTime } = await import("@/lib/time");
  const keyword = joinKeywords()[0];
  const db = getDb();
  const sql = db.$client;

  const existing = (sql.prepare("select count(*) n from subscribers").get() as { n: number }).n;
  if (existing && !process.argv.includes("--reset")) {
    console.log(`Database already has ${existing} subscribers. Run \`pnpm seed --reset\` to wipe it and reseed.`);
    return;
  }
  for (const t of ["subscribers", "consent_events", "suppressions", "messages", "campaigns", "orders", "order_items", "checkouts", "flow_jobs", "clicks", "shops"]) {
    sql.exec(`delete from ${t}`);
  }
  sql.exec("delete from sqlite_sequence");

  // Deterministic random so the demo looks the same every time.
  let seed = 20261130;
  const rnd = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
  const chance = (p: number) => rnd() < p;
  const now = Date.now();
  const DAY = 86400_000;
  const MIN = 60_000;
  const iso = (t: number) => new Date(t).toISOString();
  const store = process.env.STORE_NAME!;
  const shop = "northbound-coffee.myshopify.com";
  const site = "nbcoffee.co";

  const FIRST = ["Adrian", "Bea", "Carmen", "Dev", "Eden", "Farah", "Gus", "Hana", "Ines", "Jasper", "Kai", "Luca", "Mila", "Nico", "Olive", "Pia", "Rafael", "Sage", "Tomas", "Uma", "Vera", "Wes", "Yara", "Zane", "Alma", "Brooks", "Cyrus", "Daria", "Emil", "Freya", "Gideon", "Holly", "Idris", "Joelle", "Kofi", "Lars", "Margo", "Nell", "Oscar", "Paz", "Remy", "Sloane", "Tobias", "Vivian", "Willa", "Xavi", "Yusuf", "Zelda", "Annie", "Ben", "Clara", "Drew", "Erin", "Finn", "Gemma", "Hugo", "Isaac", "Josie", "Kira", "Leo", "Maya", "Liam", "Sofia", "Noah", "Ava", "Ethan", "Isla", "Mason", "Chloe", "Lucas", "Zoe", "Owen", "Leah", "Caleb", "Nora", "Eli", "Ruby", "Jonah", "Hazel", "Miles", "Iris", "Theo", "June", "Felix", "Priya", "Arjun", "Mei", "Kenji", "Lena", "Diego", "Camila", "Mateo", "Aisha", "Omar", "Grace", "Henry", "Quinn", "Rowan", "Tess", "Wade", "Elena", "Marco", "Nadia", "Sam", "Jess", "Dana", "Cole", "Ivy", "Reid", "Lola"];
  const AREA: [string, string][] = [
    ["212", "America/New_York"], ["646", "America/New_York"], ["617", "America/New_York"], ["202", "America/New_York"], ["305", "America/New_York"], ["404", "America/New_York"], ["215", "America/New_York"], ["704", "America/New_York"],
    ["312", "America/Chicago"], ["512", "America/Chicago"], ["612", "America/Chicago"], ["214", "America/Chicago"], ["504", "America/Chicago"], ["314", "America/Chicago"],
    ["303", "America/Denver"], ["801", "America/Denver"], ["602", "America/Phoenix"],
    ["415", "America/Los_Angeles"], ["510", "America/Los_Angeles"], ["213", "America/Los_Angeles"], ["310", "America/Los_Angeles"], ["619", "America/Los_Angeles"], ["206", "America/Los_Angeles"], ["503", "America/Los_Angeles"], ["971", "America/Los_Angeles"], ["360", "America/Los_Angeles"], ["425", "America/Los_Angeles"], ["916", "America/Los_Angeles"], ["541", "America/Los_Angeles"], ["707", "America/Los_Angeles"],
    ["718", "America/New_York"], ["347", "America/New_York"], ["773", "America/Chicago"], ["720", "America/Denver"], ["408", "America/Los_Angeles"], ["650", "America/Los_Angeles"], ["858", "America/Los_Angeles"], ["626", "America/Los_Angeles"], ["412", "America/New_York"], ["919", "America/New_York"],
  ];
  const UA = [
    "Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0 Mobile Safari/537.36",
    "Mozilla/5.0 (Linux; Android 15; SM-S938U) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Mobile Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 15_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15",
  ];
  const ip = () => `${pick(["192.0.2", "198.51.100", "203.0.113"])}.${1 + Math.floor(rnd() * 253)}`;
  const PRODUCTS: [string, string, number][] = [
    ["7001", "Holiday Blend", 19],
    ["7002", "Ethiopia Guji", 22],
    ["7003", "Colombia Huila", 20],
    ["7004", "Northbound House Blend", 17],
    ["7005", "Decaf Swiss Water", 18],
    ["7006", "Cold Brew Kit", 34],
    ["7007", "Pour-over Starter Set", 58],
    ["7008", "Stoneware Mug", 24],
    ["7009", "Subscription: 2 bags a month", 36],
  ];

  const insSub = sql.prepare(
    "insert into subscribers (phone, email, first_name, timezone, status, source, shopify_customer_id, last_order_at, created_at, confirmed_at, unsubscribed_at) values (?,?,?,?,?,?,?,?,?,?,?)",
  );
  const insConsent = sql.prepare(
    "insert into consent_events (subscriber_id, phone, type, source, consent_text, ip, user_agent, created_at) values (?,?,?,?,?,?,?,?)",
  );
  const insMsg = sql.prepare(
    "insert into messages (subscriber_id, phone, direction, kind, body, media_url, campaign_id, flow_job_id, status, skip_reason, provider, provider_id, send_after, created_at, sent_at) values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
  );
  const insClick = sql.prepare("insert into clicks (message_id, subscriber_id, url, created_at) values (?,?,?,?)");
  const insOrder = sql.prepare("insert into orders (id, shop, subscriber_id, phone, email, checkout_token, total, created_at) values (?,?,?,?,?,?,?,?)");
  const insItem = sql.prepare("insert or ignore into order_items (order_id, product_id, title) values (?,?,?)");
  const insCampaign = sql.prepare(
    "insert into campaigns (name, body, media_url, segment, status, scheduled_at, sent_at, created_at) values (?,?,?,?,?,?,?,?)",
  );
  const insJob = sql.prepare("insert into flow_jobs (flow, subscriber_id, checkout_token, run_at, status, created_at) values (?,?,?,?,?,?)");
  const insCheckout = sql.prepare(
    "insert into checkouts (token, shop, subscriber_id, phone, email, first_name, cart_url, created_at, completed_at) values (?,?,?,?,?,?,?,?,?)",
  );
  const insSupp = sql.prepare("insert or ignore into suppressions (phone, reason, created_at) values (?,?,?)");

  type Sub = { id: number; phone: string; first: string; tz: string; created: number; confirmed: number | null; unsub: number | null; orders: number[] };
  const subs: Sub[] = [];
  let tokenSeq = 0;
  const token = () => (++tokenSeq * 2654435761 % 2 ** 32).toString(36).padStart(7, "x");
  let orderSeq = 5100231;
  let providerSeq = 0;
  const providerId = () => `dry_${(++providerSeq).toString(36).padStart(6, "0")}`;

  const run = sql.transaction(() => {
    // ---------- subscribers
    const used = new Set<string>();
    const newPhone = () => {
      for (;;) {
        const [area, tz] = pick(AREA);
        const phone = `+1${area}55501${String(Math.floor(rnd() * 100)).padStart(2, "0")}`;
        if (!used.has(phone)) {
          used.add(phone);
          return { phone, tz };
        }
      }
    };
    const SOURCES: [string, number][] = [["form:popup", 0.52], ["shopify:checkout", 0.2], [`keyword:${keyword}`, 0.14], ["form:hosted", 0.1], ["admin:manual", 0.04]];
    const source = () => {
      let r = rnd();
      for (const [s, p] of SOURCES) if ((r -= p) < 0) return s;
      return "form:popup";
    };
    const createdTimes: number[] = [];
    for (let i = 0; i < 1290; i++) createdTimes.push(now - (91 + rnd() * 330) * DAY);
    for (let d = 90; d >= 0; d--) {
      // steady growth, a bump around the Black Friday popup, and the current partial day
      const bf = d <= 6 ? 2.3 : d <= 12 ? 1.4 : 1;
      let n = Math.round((15 + (90 - d) * 0.17) * bf * (0.75 + rnd() * 0.5));
      if (d === 0) n = Math.round(n * 0.55);
      for (let i = 0; i < n; i++) {
        const t = now - d * DAY - rnd() * (d === 0 ? 0.5 : 1) * DAY;
        createdTimes.push(Math.min(t, now - 20 * MIN));
      }
    }
    createdTimes.sort((a, b) => a - b);

    function addOrder(s: Sub | null, t: number, checkoutToken: string | null, boost = 1) {
      if (t > now - 5 * MIN) return;
      const id = String(orderSeq++);
      const lines = 1 + (chance(0.35) ? 1 : 0) + (chance(0.12) ? 1 : 0);
      let total = 0;
      const items: (typeof PRODUCTS)[number][] = [];
      for (let i = 0; i < lines; i++) {
        const p = pick(PRODUCTS);
        if (items.includes(p)) continue;
        items.push(p);
        total += p[2] * (1 + (chance(0.3) ? 1 : 0));
      }
      total = Math.round((total * boost + (total < 40 ? 6 : 0)) * 100) / 100;
      insOrder.run(id, shop, s?.id ?? null, s?.phone ?? null, null, checkoutToken, total, iso(t));
      for (const p of items) insItem.run(id, p[0], p[1]);
      s?.orders.push(t);
    }

    for (const created of createdTimes) {
      const { phone, tz } = newPhone();
      const first = pick(FIRST);
      const src = source();
      const recent = now - created < 2 * DAY;
      const pending = chance(recent ? 0.09 : 0.012);
      const confirmed = pending ? null : created + (20 + rnd() * 300) * 1000;
      const email = chance(0.7) ? `${first.toLowerCase()}${Math.floor(rnd() * 900 + 100)}@example.com` : null;
      const r = insSub.run(phone, email, first, tz, pending ? "pending" : "subscribed", src, chance(0.6) ? String(7200000000 + Math.floor(rnd() * 9e8)) : null, null, iso(created), confirmed ? iso(confirmed) : null, null);
      const id = Number(r.lastInsertRowid);
      const text = src.startsWith("keyword:") ? keywordConsentText(store) : consentText(store);
      const web = src.startsWith("form:") || src === "shopify:checkout";
      if (src.startsWith("keyword:")) insMsg.run(id, phone, "in", "inbound", keyword, null, null, null, "received", null, null, null, null, iso(created - 1500), iso(created - 1500));
      insConsent.run(id, phone, "requested", src, text, web ? ip() : null, web ? pick(UA) : null, iso(created));
      insMsg.run(id, phone, "out", "transactional", COPY.confirmPrompt(store), null, null, null, "sent", null, "dryrun", providerId(), iso(created), iso(created), iso(created + 2000));
      if (confirmed) {
        insMsg.run(id, phone, "in", "inbound", pick(["Y", "Y", "Yes", "y", "YES"]), null, null, null, "received", null, null, null, null, iso(confirmed), iso(confirmed));
        insConsent.run(id, phone, "confirmed", "sms:reply", "Replied Y to confirmation prompt", null, null, iso(confirmed));
      }
      subs.push({ id, phone, first, tz, created, confirmed, unsub: null, orders: [] });
    }
    // pre-window purchase history
    for (const s of subs) {
      if (s.created < now - 91 * DAY && chance(0.62)) {
        const n = 1 + Math.floor(rnd() * 3);
        for (let k = 0; k < n; k++) addOrder(s, s.created + rnd() * (now - 91 * DAY - s.created), null);
      }
    }

    const fill = (body: string, s: Sub, extra: Record<string, string> = {}) =>
      body.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => (k === "first_name" ? s.first : extra[k] ?? ""));
    const withFooter = (b: string) => (/\bstop\b/i.test(b) ? b : `${b}\n${COPY.optOutFooter}`);
    const active = (s: Sub, t: number) => s.confirmed != null && s.confirmed < t && (s.unsub == null || s.unsub > t);

    function optOut(s: Sub, t: number, word = "STOP") {
      if (s.unsub != null || t > now) return;
      s.unsub = t;
      insMsg.run(s.id, s.phone, "in", "inbound", word, null, null, null, "received", null, null, null, null, iso(t), iso(t));
      insConsent.run(s.id, s.phone, "opt_out", "sms", `Sent "${word.toUpperCase()}"`, null, null, iso(t));
      insSupp.run(s.phone, `opt_out:${word.toUpperCase()}`, iso(t));
      insMsg.run(s.id, s.phone, "out", "transactional", COPY.stopReply(store), null, null, null, "sent", null, "dryrun", providerId(), iso(t), iso(t), iso(t + 1500));
    }

    // One marketing send and what the person does after it.
    function send(s: Sub, t: number, body: string, o: { campaignId?: number; jobId?: number; url: string; ctr: number; conv: number; stop: number; boost?: number; media?: string | null }) {
      // Same rule as the dispatcher: inside the recipient's quiet hours, wait for morning.
      const sentAt = nextAllowedTime(new Date(t), s.tz).getTime();
      if (o.campaignId && chance(0.008)) {
        insMsg.run(s.id, s.phone, "out", "marketing", body, o.media ?? null, o.campaignId ?? null, o.jobId ?? null, "skipped", "frequency_cap", null, null, iso(t), iso(t), null);
        return;
      }
      if (sentAt > now) {
        insMsg.run(s.id, s.phone, "out", "marketing", body, o.media ?? null, o.campaignId ?? null, o.jobId ?? null, "queued", null, null, null, iso(sentAt), iso(t), null);
        return;
      }
      const r = insMsg.run(s.id, s.phone, "out", "marketing", withFooter(body), o.media ?? null, o.campaignId ?? null, o.jobId ?? null, "sent", null, "dryrun", providerId(), iso(sentAt), iso(t), iso(sentAt));
      const mid = Number(r.lastInsertRowid);
      const clicked = chance(o.ctr);
      if (clicked) {
        const ct = sentAt + (1 + rnd() * rnd() * 600) * MIN;
        if (ct < now) insClick.run(mid, s.id, `https://${o.url}`, iso(ct));
      }
      if (chance(clicked ? o.conv * 7 : o.conv * 0.35)) addOrder(s, sentAt + (5 + rnd() * rnd() * 3 * 24 * 60) * MIN, null, o.boost ?? 1);
      if (chance(o.stop)) optOut(s, sentAt + (1 + rnd() * 90) * MIN, pick(["STOP", "STOP", "STOP", "Stop", "stop", "UNSUBSCRIBE", "CANCEL"]));
      else if (chance(0.0012)) {
        const ht = sentAt + rnd() * 120 * MIN;
        if (ht < now) {
          insMsg.run(s.id, s.phone, "in", "inbound", "HELP", null, null, null, "received", null, null, null, null, iso(ht), iso(ht));
          insConsent.run(s.id, s.phone, "help", "sms", 'Sent "HELP"', null, null, iso(ht));
          insMsg.run(s.id, s.phone, "out", "transactional", COPY.helpReply(store), null, null, null, "sent", null, "dryrun", providerId(), iso(ht), iso(ht), iso(ht + 1500));
        }
      } else if (chance(0.002)) {
        const rt = sentAt + rnd() * 240 * MIN;
        if (rt < now) insMsg.run(s.id, s.phone, "in", "inbound", pick(["Just ordered, thank you!", "Is the Holiday Blend whole bean only?", "love this", "Do you ship to Canada?", "ok"]), null, null, null, "received", null, null, null, null, iso(rt), iso(rt));
      }
    }

    // ---------- flows config
    const flowBodies: Record<string, [number, number, string]> = {
      welcome: [1, 0, "Welcome to Northbound, {{first_name}}. Here's 10% off your first bag with code HELLO10. Fresh roasts every Tuesday: nbcoffee.co/shop"],
      abandoned_cart: [1, 60, "{{first_name}}, your beans are still in the cart. We roast Tuesday, so order today and it ships fresh: {{cart_url}}"],
      browse_abandon: [0, 30, "Still deciding, {{first_name}}? The bag you were looking at roasts again this week. nbcoffee.co/shop"],
      post_purchase: [1, 3 * 24 * 60, "Your coffee should be there by now, {{first_name}}. Brew tip: 18g to 300g water, 2:30 pour. Reorder in one tap: nbcoffee.co/reorder"],
      winback: [1, 60 * 24 * 60, "{{first_name}}, it's been a minute. Your next bag is 15% off with code COMEBACK15: nbcoffee.co/shop"],
    };
    for (const [k, [en, delay, body]] of Object.entries(flowBodies)) {
      sql.prepare("update flows set enabled = ?, delay_minutes = ?, body = ? where key = ?").run(en, delay, body, k);
    }
    const job = (flow: string, s: Sub, runAt: number, status = "done", checkout: string | null = null) =>
      Number(insJob.run(flow, s.id, checkout, iso(runAt), status, iso(runAt - 1000)).lastInsertRowid);

    // ---------- welcome flow
    for (const s of subs) {
      if (!s.confirmed || s.confirmed < now - 90 * DAY) continue;
      const t = s.confirmed + 4000;
      const jid = job("welcome", s, t);
      send(s, t, fill(flowBodies.welcome[2], s), { jobId: jid, url: `${site}/shop`, ctr: 0.24, conv: 0.05, stop: 0.006 });
    }

    // ---------- campaigns
    type C = [number, string, string, { type: string; days?: number; product?: string }, number];
    const CAMPAIGNS: C[] = [
      [88, "Fall harvest lineup", "{{first_name}}, the fall lineup just landed. Three new single origins, roasted this morning: nbcoffee.co/fall", { type: "all" }, 1],
      [81, "Colombia Huila single origin", "New single origin: Colombia Huila. Red apple, panela, milk chocolate. 40 bags this week: nbcoffee.co/huila", { type: "all" }, 1],
      [74, "Cold brew kit restock", "{{first_name}}, the Cold Brew Kit is back in stock. Last time it sold out in 2 days: nbcoffee.co/coldbrew", { type: "all" }, 0.9],
      [67, "Free shipping weekend", "Free shipping on every order this weekend, no minimum. Through Sunday night: nbcoffee.co", { type: "all" }, 1.1],
      [60, "Ethiopia Guji is back", "Ethiopia Guji is back, {{first_name}}. Blueberry, jasmine, bright finish. nbcoffee.co/guji", { type: "all" }, 1.2],
      [53, "Subscribe and save 15%", "Never run out. Subscribe to any bag and save 15% on every delivery: nbcoffee.co/subscribe", { type: "all" }, 1],
      [46, "We miss you", "{{first_name}}, it's been a while. 15% off your next bag with code BACK15: nbcoffee.co", { type: "no_order_days", days: 60 }, 0.8],
      [39, "Dark roast for dark nights", "Short days call for a darker roast. Meet Night Shift, our new French roast: nbcoffee.co/nightshift", { type: "all" }, 1],
      [32, "Holiday Blend early access", "{{first_name}}, you get Holiday Blend 48 hours before everyone else. Cinnamon, dark cherry, cocoa: nbcoffee.co/holiday", { type: "all" }, 1.5],
      [25, "Gift guide under $40", "Gifts for the coffee person in your life, all under $40: nbcoffee.co/gifts", { type: "all" }, 1.2],
      [18, "Holiday Blend restock", "Holiday Blend is back after selling out in 3 days. Grab a bag before it goes again: nbcoffee.co/holiday", { type: "purchased", product: "Holiday Blend" }, 1.3],
      [10, "Pour-over starter set", "{{first_name}}, everything you need for a better morning cup, in one box. $58: nbcoffee.co/pourover", { type: "all" }, 1.1],
      [6, "Black Friday preview", "Black Friday starts Friday. Subscribers get in Thursday night at 8 PM. Set a reminder, {{first_name}}.", { type: "all" }, 1.2],
      [3, "Black Friday: 25% off", "{{first_name}}, Black Friday is live. 25% off everything we roast, through Monday: nbcoffee.co/bf", { type: "all" }, 2.4],
      [1, "Small batch Saturday", "Today only: our roaster's reserve, 60 bags. When it's gone it's gone: nbcoffee.co/reserve", { type: "all" }, 1.6],
    ];
    for (const [d, name, body, seg, boost] of CAMPAIGNS) {
      const day = new Date(now - d * DAY);
      day.setUTCHours(17 + (d % 3 === 0 ? 1 : 0), d % 2 ? 0 : 30, 0, 0);
      const t = Math.min(day.getTime(), now - 3 * 60 * MIN);
      const media = name.startsWith("Black Friday: 25%") || name.startsWith("Holiday Blend early") ? "/placeholder-mms.svg" : null;
      const cid = Number(insCampaign.run(name, body, media, JSON.stringify(seg), "sent", null, iso(t), iso(t - 2 * DAY)).lastInsertRowid);
      let i = 0;
      for (const s of subs) {
        if (!active(s, t)) continue;
        if (seg.type === "no_order_days") {
          const last = s.orders.filter((o) => o < t).sort((a, b) => b - a)[0];
          if (last && last > t - (seg.days ?? 60) * DAY) continue;
        }
        if (seg.type === "purchased" && !(s.orders.length && chance(0.4))) continue;
        send(s, t + i++ * 1000, fill(body, s), { campaignId: cid, url: body.match(/nbcoffee\.co\S*/)?.[0] ?? site, ctr: 0.085 * (0.8 + boost * 0.25), conv: 0.012 * boost, stop: 0.0042, boost: boost > 2 ? 1.25 : 1, media });
      }
    }
    // upcoming and drafts
    const cm = new Date(now + DAY);
    cm.setUTCHours(17, 0, 0, 0);
    insCampaign.run("Cyber Monday: last call", "Last call, {{first_name}}. 25% off ends tonight at midnight: nbcoffee.co/bf", null, JSON.stringify({ type: "all" }), "scheduled", iso(cm.getTime()), null, iso(now - 4 * 60 * MIN));
    insCampaign.run("Holiday gift boxes", "Gift boxes are here. Three bags, one mug, wrapped and shipped by Dec 19: nbcoffee.co/giftbox", null, JSON.stringify({ type: "all" }), "draft", null, null, iso(now - 26 * 60 * MIN));
    insCampaign.run("December roaster's notes", "{{first_name}}, here's what we're roasting in December.", null, JSON.stringify({ type: "no_order_days", days: 30 }), "draft", null, null, iso(now - 50 * 60 * MIN));

    // Opt-outs only come from the welcome and campaign passes above, which run in time order.
    // Later passes read the final opt-out times, so nobody is texted after STOP.
    // ---------- abandoned cart
    for (let d = 90; d >= 0; d--) {
      const n = Math.round((7 + (90 - d) * 0.06) * (d <= 4 ? 2.2 : 1) * (0.7 + rnd() * 0.6));
      for (let i = 0; i < n; i++) {
        const t = now - d * DAY - rnd() * DAY;
        const s = pick(subs);
        if (!active(s, t) || t > now - 10 * MIN) continue;
        const tok = token();
        const completedFast = chance(0.33);
        const done = completedFast ? t + (5 + rnd() * 40) * MIN : null;
        insCheckout.run(tok, shop, s.id, s.phone, null, s.first, `https://${site}/cart/c/${tok}`, iso(t), done && done < now ? iso(done) : null);
        const runAt = t + 60 * MIN;
        if (done) {
          job("abandoned_cart", s, runAt, "cancelled", tok);
          if (done < now) addOrder(s, done, tok);
          continue;
        }
        if (runAt > now) {
          job("abandoned_cart", s, runAt, "pending", tok);
          continue;
        }
        const jid = job("abandoned_cart", s, runAt, "done", tok);
        send(s, runAt, fill(flowBodies.abandoned_cart[2], s, { cart_url: `${site}/c/${tok.slice(0, 5)}` }), { jobId: jid, url: `${site}/c/${tok.slice(0, 5)}`, ctr: 0.31, conv: 0.085, stop: 0 });
      }
    }

    // ---------- winback
    for (let d = 90; d >= 0; d--) {
      const t = now - d * DAY - 0.4 * DAY;
      if (t > now) continue;
      for (const s of subs) {
        if (!active(s, t) || !chance(0.0035)) continue;
        const last = s.orders.filter((o) => o < t).sort((a, b) => b - a)[0];
        if (!last || last > t - 60 * DAY) continue;
        const jid = job("winback", s, t);
        send(s, t, fill(flowBodies.winback[2], s), { jobId: jid, url: `${site}/shop`, ctr: 0.12, conv: 0.03, stop: 0 });
      }
    }

    // ---------- organic orders from subscribers and non-subscribers
    for (let d = 90; d >= 0; d--) {
      const n = Math.round((d <= 4 ? 30 : 13) * (0.7 + rnd() * 0.6));
      for (let i = 0; i < n; i++) addOrder(chance(0.5) ? pick(subs) : null, now - d * DAY - rnd() * DAY, null);
    }

    // ---------- post-purchase, from orders placed by subscribed people
    for (const s of subs) {
      for (const o of [...s.orders]) {
        const t = o + 3 * DAY;
        if (o < now - 93 * DAY || !active(s, o)) continue;
        if (t > now) {
          job("post_purchase", s, t, "pending");
          continue;
        }
        if (!active(s, t)) continue;
        const jid = job("post_purchase", s, t);
        send(s, t, fill(flowBodies.post_purchase[2], s), { jobId: jid, url: `${site}/reorder`, ctr: 0.16, conv: 0.026, stop: 0 });
      }
    }

    // ---------- final subscriber state
    const upd = sql.prepare("update subscribers set status = ?, unsubscribed_at = ?, last_order_at = ? where id = ?");
    for (const s of subs) {
      const last = s.orders.length ? Math.max(...s.orders) : null;
      upd.run(s.unsub ? "unsubscribed" : s.confirmed ? "subscribed" : "pending", s.unsub ? iso(s.unsub) : null, last ? iso(last) : null, s.id);
    }
    sql.prepare("insert or replace into shops (domain, access_token, scopes, installed_at) values (?,?,?,?)").run(shop, null, "read_orders,read_checkouts,read_products,read_customers", iso(now - 410 * DAY));
  });
  run();

  const n = (q: string) => (sql.prepare(q).get() as { n: number }).n;
  console.log(
    `Seeded ${store}: ${n("select count(*) n from subscribers")} subscribers (${n("select count(*) n from subscribers where status='subscribed'")} subscribed), ` +
      `${n("select count(*) n from messages")} messages, ${n("select count(*) n from orders")} orders, ${n("select count(*) n from clicks")} clicks, ` +
      `${n("select count(*) n from consent_events")} consent events, ${n("select count(*) n from campaigns")} campaigns`,
  );
}

main();
