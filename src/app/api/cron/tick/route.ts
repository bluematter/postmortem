import { tick } from "@/lib/scheduler";
import { config } from "@/lib/config";

// Call every minute from any cron (Vercel Cron, GitHub Actions, crontab + curl).
export async function POST(req: Request) {
  const secret = config.cronSecret;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  return Response.json(await tick());
}

export const GET = POST;
