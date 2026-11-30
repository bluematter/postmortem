import { suggestCopy } from "@/lib/ai/copy";

export async function POST(req: Request) {
  const { brief } = (await req.json().catch(() => ({}))) as { brief?: string };
  return Response.json(await suggestCopy(String(brief || "General promotion for new arrivals").slice(0, 1000)));
}
