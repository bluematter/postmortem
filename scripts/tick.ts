import "./env";
import { tick } from "@/lib/scheduler";

const loop = process.argv.includes("--loop");

async function run() {
  const r = await tick();
  console.log(new Date().toISOString(), JSON.stringify(r));
}

if (loop) {
  run();
  setInterval(run, 60_000);
} else {
  run().then(() => process.exit(0));
}
