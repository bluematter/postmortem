import { completeInstall } from "@/lib/shopify";
import { config } from "@/lib/config";

// Step 2 of Shopify OAuth: verify HMAC and state, swap the code for a token, register webhooks.
export async function GET(req: Request) {
  try {
    const shop = await completeInstall(new URL(req.url).searchParams);
    return Response.redirect(`${config.appUrl}/settings?installed=${encodeURIComponent(shop)}`, 302);
  } catch (e) {
    return new Response(`Install failed: ${(e as Error).message}`, { status: 400 });
  }
}
