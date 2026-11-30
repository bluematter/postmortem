import crypto from "node:crypto";
import { config } from "../config";
import { placeholderImage, type MediaProvider } from "./index";

const BASE = "https://www.wireflow.ai";

type GenData = {
  id: string;
  status: string;
  outputs?: string[];
  error?: { code?: string; message?: string } | null;
  poll?: string;
};

// Docs: https://www.wireflow.ai/docs/api/run-one-model-without-a-workflow
export const wireflowProvider: MediaProvider = {
  name: "wireflow",
  async generateImage(prompt) {
    const key = config.wireflowKey;
    if (!key) return placeholderImage("No WIREFLOW_API_KEY set. Get a free key to generate MMS images.");
    const headers = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };

    const start = await fetch(`${BASE}/api/v1/generate`, {
      method: "POST",
      headers: { ...headers, "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({ model: config.wireflowImageModel, input: { prompt } }),
    });
    if (!start.ok) return placeholderImage(`Wireflow start failed (${start.status})`);
    const { data } = (await start.json()) as { data: GenData };

    const deadline = Date.now() + 120_000;
    let cur = data;
    while (!["completed", "failed", "timeout", "cancelled"].includes(cur.status) && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 3000));
      const res = await fetch(`${BASE}/api/v1/generate/${encodeURIComponent(data.id)}`, { headers });
      if (!res.ok) continue;
      cur = ((await res.json()) as { data: GenData }).data;
    }
    const url = cur.outputs?.[0];
    if (cur.status === "completed" && url) return { ok: true, url, provider: "wireflow" };
    return placeholderImage(`Wireflow generation ${cur.status}${cur.error?.code ? `: ${cur.error.code}` : ""}`);
  },
};
