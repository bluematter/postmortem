import "./env";

// Runs the whole loop against the dry run provider, in a throwaway database:
// signup -> consent log -> Y confirmation -> welcome flow -> campaign -> STOP -> campaign skipped.
process.env.SMS_PROVIDER = "dryrun";
process.env.DATABASE_PATH = process.env.DEMO_DATABASE_PATH || "./data/demo.db";
// Make the demo independent of the clock: no quiet hours.
process.env.QUIET_HOURS_START = "0";
process.env.QUIET_HOURS_END = "0";

import fs from "node:fs";

async function main() {
  for (const f of [process.env.DATABASE_PATH!, `${process.env.DATABASE_PATH}-wal`, `${process.env.DATABASE_PATH}-shm`]) {
    fs.rmSync(f, { force: true });
  }
  const { getDb, schema } = await import("@/db");
  const { requestSignup } = await import("@/lib/subscribers");
  const { handleInbound } = await import("@/lib/inbound");
  const { createCampaign, launchCampaign } = await import("@/lib/campaigns");
  const { tick } = await import("@/lib/scheduler");
  const db = getDb();
  const step = (s: string) => console.log(`\n== ${s}`);
  const phone = "+15555550199";

  step("1. Web signup (double opt-in request)");
  await requestSignup({ phone: "(555) 555-0199", firstName: "Sam", timezone: "America/New_York", source: "form:popup", ip: "198.51.100.4", userAgent: "demo" });

  step("2. Subscriber replies Y");
  console.log("inbound result:", await handleInbound(phone, "Y"));
  console.log("tick:", JSON.stringify(await tick()));

  step("3. Campaign to all subscribers");
  const c = createCampaign({ name: "Demo drop", body: "Hi {{first_name}}, new arrivals are live. yourstore.com/new", segment: { type: "all" } });
  console.log("queued:", launchCampaign(c.id));
  console.log("tick:", JSON.stringify(await tick()));

  step("4. Second campaign is queued, then the subscriber replies STOP before it goes out");
  const c2 = createCampaign({ name: "Demo drop 2", body: "One more thing, {{first_name}}.", segment: { type: "all" } });
  console.log("queued:", launchCampaign(c2.id));
  console.log("inbound result:", await handleInbound(phone, "stop"));

  step("5. Dispatcher re-checks consent at send time: the queued message is skipped");
  console.log("tick:", JSON.stringify(await tick()));

  step("Consent log");
  for (const e of db.select().from(schema.consentEvents).all()) {
    console.log(`${e.createdAt}  ${e.type.padEnd(12)} ${e.source.padEnd(12)} ${e.consentText}`);
  }
  step("Message log");
  for (const m of db.select().from(schema.messages).all()) {
    console.log(`${m.direction.padEnd(3)} ${m.kind.padEnd(13)} ${m.status.padEnd(8)} ${m.skipReason ? `[${m.skipReason}] ` : ""}${m.body.replace(/\n/g, " / ")}`);
  }
  step("Suppression list");
  console.log(db.select().from(schema.suppressions).all());
}

main();
