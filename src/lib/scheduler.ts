import { launchDueCampaigns } from "./campaigns";
import { processDueFlowJobs, startWinbacks } from "./flows";
import { dispatchQueue } from "./send";

// One pass of background work. Call it from cron (POST /api/cron/tick), `pnpm tick`, or the dashboard button.
export async function tick() {
  const campaignMessages = launchDueCampaigns();
  startWinbacks();
  const flowMessages = processDueFlowJobs();
  const dispatch = await dispatchQueue();
  return { campaignMessages, flowMessages, ...dispatch };
}
