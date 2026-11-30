import { config } from "@/lib/config";
import { consentText } from "@/lib/flow-defaults";
import { JoinForm } from "@/components/JoinForm";

// Public hosted signup page. Same endpoint and consent text as the embed snippet.
export default function Join() {
  return (
    <div className="card" style={{ maxWidth: 440, margin: "40px auto" }}>
      <h1>Text updates from {config.storeName}</h1>
      <JoinForm consent={consentText()} />
    </div>
  );
}
