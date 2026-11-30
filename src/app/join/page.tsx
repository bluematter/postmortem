import { config } from "@/lib/config";
import { consentText } from "@/lib/flow-defaults";
import { JoinForm } from "@/components/JoinForm";

// Public hosted signup page. Same endpoint and consent text as the embed snippet.
export default function Join() {
  return (
    <div className="card card-b join-page">
      <h1 style={{ fontSize: 22, letterSpacing: "-0.03em", marginTop: 0 }}>Text updates from {config.storeName}</h1>
      <JoinForm consent={consentText()} />
    </div>
  );
}
