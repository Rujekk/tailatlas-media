// LongTail Atlas server — zero-dependency Node. Key server-side only;
// without a key the UI runs on a labeled dated snapshot.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { hasKey, buildDataset } from "./lib/coingecko.js";
try {
  const env = await readFile(new URL(".env", import.meta.url), "utf8");
  for (const line of env.split("\n")) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch {}
const PORT = Number(process.env.PORT || 8793);
const files = {
  "/": ["./public/index.html", "text/html; charset=utf-8"],
  "/index.html": ["./public/index.html", "text/html; charset=utf-8"],
  "/lib/atlas.js": ["./lib/atlas.js", "text/javascript; charset=utf-8"],
  "/snapshot.json": ["./public/snapshot.json", "application/json"],
};
const cache = {};
const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const json = (code, obj) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); };
  try {
    if (files[url.pathname]) {
      if (!cache[url.pathname]) cache[url.pathname] = await readFile(new URL(files[url.pathname][0], import.meta.url), "utf8");
      res.writeHead(200, { "content-type": files[url.pathname][1] });
      return res.end(cache[url.pathname]);
    }
    if (url.pathname === "/api/status") return json(200, { live: hasKey(), service: "tailatlas" });
    if (url.pathname === "/api/dataset") {
      if (!hasKey()) return json(503, { error: "No CoinGecko API key on server; snapshot mode only." });
      return json(200, await buildDataset({ force: url.searchParams.get("force") === "1" }));
    }
    return json(404, { error: "Not found" });
  } catch (e) { return json(502, { error: String(e.message || e) }); }
});
server.listen(PORT, () => console.log(`LongTail Atlas on http://localhost:${PORT} (live=${hasKey()})`));
