import { requestSignup } from "@/lib/subscribers";
import { consentText } from "@/lib/flow-defaults";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

// Public signup endpoint used by the embed snippet and /join.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (body.consent !== true) {
    return Response.json({ error: "Consent checkbox is required" }, { status: 400, headers: CORS });
  }
  const s = (k: string) => (typeof body[k] === "string" ? (body[k] as string).slice(0, 200) : null);
  const source = s("source")?.replace(/[^\w:.-]/g, "") || "form:embed";
  const r = await requestSignup({
    phone: s("phone") ?? "",
    firstName: s("firstName"),
    email: s("email"),
    timezone: s("timezone"),
    source,
    // The server decides the consent text, so the log always matches what the form showed.
    consentText: consentText(),
    ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    userAgent: req.headers.get("user-agent"),
  });
  if (!r.ok) return Response.json({ error: r.error }, { status: 400, headers: CORS });
  return Response.json({ ok: true, status: r.alreadySubscribed ? "subscribed" : "pending" }, { headers: CORS });
}
