import { getMediaProvider } from "@/lib/media";

export const maxDuration = 150;

export async function POST(req: Request) {
  const { prompt } = (await req.json().catch(() => ({}))) as { prompt?: string };
  if (!prompt) return Response.json({ ok: false, error: "Prompt required" }, { status: 400 });
  return Response.json(await getMediaProvider().generateImage(String(prompt).slice(0, 1000)));
}
