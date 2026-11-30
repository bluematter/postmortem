import { handleCheckout, handleOrder, verifyWebhook } from "@/lib/shopify";

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyWebhook(raw, req.headers.get("x-shopify-hmac-sha256"))) {
    return new Response("Invalid HMAC", { status: 401 });
  }
  const topic = req.headers.get("x-shopify-topic") || "";
  const shop = req.headers.get("x-shopify-shop-domain") || "";
  let payload: any;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }
  let result = "ignored";
  if (topic === "checkouts/create" || topic === "checkouts/update") result = handleCheckout(shop, payload);
  else if (topic === "orders/create") result = handleOrder(shop, payload);
  return Response.json({ ok: true, topic, result });
}
