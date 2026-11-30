import { buildInstallUrl, isValidShopDomain } from "@/lib/shopify";
import { config } from "@/lib/config";

// Step 1 of Shopify OAuth: /api/shopify/install?shop=your-store.myshopify.com
export function GET(req: Request) {
  const shop = (new URL(req.url).searchParams.get("shop") || "").toLowerCase();
  if (!isValidShopDomain(shop)) return new Response("Pass ?shop=your-store.myshopify.com", { status: 400 });
  if (!config.shopify.apiKey || !config.shopify.apiSecret) {
    return new Response("Set SHOPIFY_API_KEY and SHOPIFY_API_SECRET to use OAuth install. See README.", { status: 501 });
  }
  return Response.redirect(buildInstallUrl(shop), 302);
}
