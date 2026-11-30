import fs from "node:fs";

// Same files Next.js reads, earlier ones win.
for (const f of [".env.local", ".env"]) {
  if (fs.existsSync(f)) process.loadEnvFile(f);
}
