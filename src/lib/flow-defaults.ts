import { config } from "./config";

export const DEFAULT_FLOWS = [
  {
    key: "welcome" as const,
    enabled: true,
    delayMinutes: 0,
    body: "Welcome {{first_name}}! You're in. Watch this space for early drops and members-only deals.",
  },
  {
    key: "abandoned_cart" as const,
    enabled: true,
    delayMinutes: 60,
    body: "Hey {{first_name}}, your cart is still waiting. Pick up where you left off: {{cart_url}}",
  },
];

// Exact text shown next to every signup form and stored with each consent record.
export function consentText(storeName = config.storeName) {
  return (
    `By submitting, you agree to receive recurring automated marketing text messages from ${storeName} ` +
    `at the number provided. Consent is not a condition of purchase. Msg frequency varies. ` +
    `Msg and data rates may apply. Reply HELP for help and STOP to cancel.`
  );
}

export function keywordConsentText(storeName = config.storeName) {
  return (
    `Texted a join keyword to ${storeName}. Confirmation reply required. ` +
    `Recurring automated marketing texts. Consent is not a condition of purchase. ` +
    `Msg and data rates may apply. Reply HELP for help and STOP to cancel.`
  );
}

export const COPY = {
  confirmPrompt: (store = config.storeName) =>
    `${store}: Reply Y to confirm you want recurring automated marketing texts. Consent is not a condition of purchase. Msg frequency varies. Msg and data rates may apply. Reply HELP for help, STOP to cancel.`,
  stopReply: (store = config.storeName) =>
    `${store}: You are unsubscribed and will get no more messages. Reply START to rejoin.`,
  helpReply: (store = config.storeName) =>
    `${store}: Recurring marketing texts. Msg and data rates may apply. Reply STOP to cancel.`,
  rejoinReply: (store = config.storeName) =>
    `${store}: You are subscribed again. Reply HELP for help, STOP to cancel.`,
  optOutFooter: "Reply STOP to opt out",
};
