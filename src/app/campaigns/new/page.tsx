import { CampaignComposer } from "@/components/CampaignComposer";
import { createCampaignAction } from "../../actions";
import { config } from "@/lib/config";
import { WIREFLOW_SIGNUP_URL } from "@/lib/brand";

export default function NewCampaign() {
  return (
    <>
      <h1>New campaign</h1>
      <div className="card">
        <CampaignComposer
          action={createCampaignAction}
          hasAnthropic={!!config.anthropicKey}
          hasWireflow={!!config.wireflowKey}
          wireflowSignupUrl={WIREFLOW_SIGNUP_URL}
        />
      </div>
    </>
  );
}
