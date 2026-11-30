import { config } from "../config";

const PLACEHOLDERS = [
  "{{first_name}}, new drop just landed. First come, first served: yourstore.com/new",
  "Back in stock and going fast. Grab yours before it's gone: yourstore.com/new",
  "Members only: 15% off today with code TEXT15. yourstore.com/new",
];

export type CopyResult = { suggestions: string[]; source: "anthropic" | "placeholder"; note?: string };

export async function suggestCopy(brief: string, count = 3): Promise<CopyResult> {
  if (!config.anthropicKey) {
    return {
      suggestions: PLACEHOLDERS.slice(0, count),
      source: "placeholder",
      note: "Set ANTHROPIC_API_KEY for AI suggestions. These are examples.",
    };
  }
  const prompt =
    `Write ${count} SMS marketing messages for a Shopify store called "${config.storeName}".\n` +
    `Brief: ${brief}\n` +
    `Rules: each under 140 characters, plain friendly tone, at most one emoji, no em dashes, ` +
    `you may use the {{first_name}} placeholder and put a link as yourstore.com/new, do not add opt-out text (the app adds it).\n` +
    `Return only a JSON array of strings.`;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": config.anthropicKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: config.anthropicModel,
      max_tokens: 600,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) {
    return { suggestions: PLACEHOLDERS.slice(0, count), source: "placeholder", note: `AI request failed (${res.status})` };
  }
  const json = (await res.json()) as { content?: { type: string; text?: string }[] };
  const text = json.content?.find((c) => c.type === "text")?.text ?? "";
  const match = text.match(/\[[\s\S]*\]/);
  try {
    const arr = JSON.parse(match ? match[0] : text);
    if (Array.isArray(arr)) return { suggestions: arr.map(String).slice(0, count), source: "anthropic" };
  } catch {}
  return { suggestions: text.split("\n").filter(Boolean).slice(0, count), source: "anthropic" };
}
