import { config } from "../config";
import { dryRunProvider } from "./dryrun";
import { twilioProvider } from "./twilio";

export type OutboundSms = { to: string; body: string; mediaUrl?: string | null };
export type SendResult = { ok: true; providerId: string } | { ok: false; error: string };

export interface SmsProvider {
  name: string;
  send(msg: OutboundSms): Promise<SendResult>;
}

export function getProvider(): SmsProvider {
  return config.smsProvider === "twilio" ? twilioProvider : dryRunProvider;
}
