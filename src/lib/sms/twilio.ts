import crypto from "node:crypto";
import { config } from "../config";
import type { SmsProvider } from "./provider";

// Plain REST call, no SDK. Uses the store owner's own Twilio account.
export const twilioProvider: SmsProvider = {
  name: "twilio",
  async send({ to, body, mediaUrl }) {
    const { accountSid, authToken, from, messagingServiceSid } = config.twilio;
    if (!accountSid || !authToken) return { ok: false, error: "Twilio keys missing" };
    if (!from && !messagingServiceSid) return { ok: false, error: "Set TWILIO_FROM_NUMBER or TWILIO_MESSAGING_SERVICE_SID" };

    const form = new URLSearchParams({ To: to, Body: body });
    if (messagingServiceSid) form.set("MessagingServiceSid", messagingServiceSid);
    else form.set("From", from);
    if (mediaUrl) form.append("MediaUrl", mediaUrl);

    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: "Basic " + Buffer.from(`${accountSid}:${authToken}`).toString("base64"),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form,
    });
    const json = (await res.json().catch(() => ({}))) as { sid?: string; message?: string; code?: number };
    if (!res.ok || !json.sid) return { ok: false, error: `${json.code ?? res.status}: ${json.message ?? "send failed"}` };
    return { ok: true, providerId: json.sid };
  },
};

// https://www.twilio.com/docs/usage/security#validating-requests
export function verifyTwilioSignature(url: string, params: Record<string, string>, signature: string | null) {
  const token = config.twilio.authToken;
  if (!token) return true; // dry run / local: nothing to verify against
  if (!signature) return false;
  const data = Object.keys(params)
    .sort()
    .reduce((acc, k) => acc + k + params[k], url);
  const expected = crypto.createHmac("sha1", token).update(data).digest("base64");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
