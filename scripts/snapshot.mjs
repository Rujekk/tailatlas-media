import { readFile, writeFile } from "node:fs/promises";
try {
  const env = await readFile(new URL("../.env", import.meta.url), "utf8");
  for (const line of env.split("\n")) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch {}
const { buildDataset } = await import("../lib/coingecko.js");
const data = await buildDataset({ force: true });
await writeFile(new URL("../public/snapshot.json", import.meta.url), JSON.stringify({ ...data, mode: "snapshot" }));
console.log("snapshot coins:", data.coins.length, "fetchedAtUtc:", data.fetchedAtUtc);
