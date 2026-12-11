import { buildDataset, hasKey } from "../lib/coingecko.js";
export default async function handler(req, res) {
  if (!hasKey()) return res.status(503).json({ error: "No CoinGecko API key configured." });
  try { res.status(200).json(await buildDataset()); }
  catch (e) { res.status(502).json({ error: String(e.message || e) }); }
}
