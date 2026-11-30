import type { SmsProvider } from "./provider";

// Sends nothing. Prints the message so you can try every flow without a Twilio account.
// The message row in the database is the record of what would have gone out.
export const dryRunProvider: SmsProvider = {
  name: "dryrun",
  async send({ to, body, mediaUrl }) {
    console.log(`[dryrun sms] to=${to}${mediaUrl ? ` media=${mediaUrl}` : ""}\n  ${body}`);
    return { ok: true, providerId: `dry_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}` };
  },
};
