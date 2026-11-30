import { NextResponse, type NextRequest } from "next/server";

// Public routes: signup, embed, provider webhooks (they verify their own signatures), cron (CRON_SECRET).
const PUBLIC = ["/join", "/embed.js", "/api/subscribe", "/api/twilio/", "/api/shopify/", "/api/cron/", "/placeholder-mms.svg"];

export function middleware(req: NextRequest) {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) return NextResponse.next();
  const path = req.nextUrl.pathname;
  if (PUBLIC.some((p) => path === p || path.startsWith(p))) return NextResponse.next();
  const auth = req.headers.get("authorization") || "";
  const [scheme, encoded] = auth.split(" ");
  if (scheme === "Basic" && encoded) {
    const [, pass] = atob(encoded).split(":");
    if (pass === password) return NextResponse.next();
  }
  return new NextResponse("Authentication required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="admin"' },
  });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
