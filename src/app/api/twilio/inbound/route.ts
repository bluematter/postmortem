import { handleInbound } from "@/lib/inbound";
import { verifyTwilioSignature } from "@/lib/sms/twilio";
import { config } from "@/lib/config";
import { dispatchQueue } from "@/lib/send";
import { processDueFlowJobs } from "@/lib/flows";

// Twilio "A message comes in" webhook. Replies are sent through the provider, so TwiML stays empty.
export async function POST(req: Request) {
  const form = await req.formData();
  const params: Record<string, string> = {};
  form.forEach((v, k) => (params[k] = String(v)));
  const url = `${config.appUrl}/api/twilio/inbound`;
  if (!verifyTwilioSignature(url, params, req.headers.get("x-twilio-signature"))) {
    return new Response("Invalid signature", { status: 403 });
  }
  await handleInbound(params.From ?? "", params.Body ?? "", "sms");
  // A confirmation may have started the welcome flow; send it now if it is due.
  processDueFlowJobs();
  await dispatchQueue(20).catch(() => {});
  return new Response("<Response></Response>", { headers: { "Content-Type": "text/xml" } });
}
