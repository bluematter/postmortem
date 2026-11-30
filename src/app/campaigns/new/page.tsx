import { CampaignComposer } from "@/components/CampaignComposer";
import { createCampaignAction } from "../../actions";
import { config } from "@/lib/config";
import { WIREFLOW_SIGNUP_URL } from "@/lib/brand";
import { COPY } from "@/lib/flow-defaults";
import { noOrderCount, topProducts } from "@/lib/analytics";
import { resolveSegment } from "@/lib/segments";
import { fmtHour } from "@/components/ui";

export default function NewCampaign() {
  const noOrder = Object.fromEntries([30, 60, 90, 180].map((d) => [String(d), noOrderCount(d)]));
  return (
    <>
      <CampaignComposer
        action={createCampaignAction}
        hasAnthropic={!!config.anthropicKey}
        hasWireflow={!!config.wireflowKey}
        wireflowSignupUrl={WIREFLOW_SIGNUP_URL}
        store={config.storeName}
        stopReply={COPY.stopReply()}
        helpReply={COPY.helpReply()}
        quietStart={config.quietStart}
        quietEnd={config.quietEnd}
        quietLabel={`${fmtHour(config.quietStart)} to ${fmtHour(config.quietEnd)}`}
        capLabel={`Nobody gets more than ${config.freqCapCount} texts in ${config.freqCapDays} days`}
        audience={{ all: resolveSegment({ type: "all" }).length, products: topProducts(), noOrder }}
      />
    </>
  );
}
