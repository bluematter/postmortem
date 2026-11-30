const env = (k: string, d = "") => (process.env[k] ?? "").trim() || d;
const num = (k: string, d: number) => {
  const v = Number(env(k));
  return Number.isFinite(v) && env(k) !== "" ? v : d;
};

export const config = {
  get appUrl() {
    return env("APP_URL", "http://localhost:3200").replace(/\/$/, "");
  },
  get dbPath() {
    return env("DATABASE_PATH", "./data/sms.db");
  },
  get storeName() {
    return env("STORE_NAME", "Your Store");
  },
  get adminPassword() {
    return env("ADMIN_PASSWORD");
  },
  get smsProvider(): "twilio" | "dryrun" {
    const p = env("SMS_PROVIDER");
    if (p === "twilio" || p === "dryrun") return p;
    return env("TWILIO_ACCOUNT_SID") && env("TWILIO_AUTH_TOKEN") ? "twilio" : "dryrun";
  },
  twilio: {
    get accountSid() {
      return env("TWILIO_ACCOUNT_SID");
    },
    get authToken() {
      return env("TWILIO_AUTH_TOKEN");
    },
    get from() {
      return env("TWILIO_FROM_NUMBER");
    },
    get messagingServiceSid() {
      return env("TWILIO_MESSAGING_SERVICE_SID");
    },
  },
  shopify: {
    get apiKey() {
      return env("SHOPIFY_API_KEY");
    },
    get apiSecret() {
      return env("SHOPIFY_API_SECRET");
    },
    get scopes() {
      return env("SHOPIFY_SCOPES", "read_orders,read_checkouts,read_products,read_customers");
    },
    apiVersion: "2025-07",
  },
  get anthropicKey() {
    return env("ANTHROPIC_API_KEY");
  },
  get anthropicModel() {
    return env("ANTHROPIC_MODEL", "claude-sonnet-5-5");
  },
  get wireflowKey() {
    return env("WIREFLOW_API_KEY");
  },
  get wireflowImageModel() {
    return env("WIREFLOW_IMAGE_MODEL", "flux-schnell");
  },
  get defaultTimezone() {
    return env("DEFAULT_TIMEZONE", "America/New_York");
  },
  get quietStart() {
    return num("QUIET_HOURS_START", 21);
  },
  get quietEnd() {
    return num("QUIET_HOURS_END", 8);
  },
  get freqCapCount() {
    return num("FREQUENCY_CAP_COUNT", 4);
  },
  get freqCapDays() {
    return num("FREQUENCY_CAP_DAYS", 7);
  },
  get sendRatePerSecond() {
    return num("SEND_RATE_PER_SECOND", 1);
  },
  get cronSecret() {
    return env("CRON_SECRET");
  },
};
