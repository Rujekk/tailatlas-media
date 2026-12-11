// Server-side CoinGecko markets dataset. Key never leaves the server.
// TTL cache + exponential backoff on 429/5xx; stale cache served on failure
// with an explicit flag so the UI can badge it honestly.
const URL_ = "https://pro-api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=1&price_change_percentage=24h,7d&sparkline=true";
const SOLANA_URL = "https://pro-api.coingecko.com/api/v3/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=250&page=1";
export function hasKey() { return Boolean(process.env.COINGECKO_API_KEY); }
const TTL_MS = 5 * 60 * 1000;
let cache = null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url) {
  let lastErr;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, { headers: { "x-cg-pro-api-key": process.env.COINGECKO_API_KEY, accept: "application/json" } });
      if (res.status === 429 || res.status >= 500) throw new Error(`CoinGecko HTTP ${res.status}`);
      if (!res.ok) throw new Error(`CoinGecko HTTP ${res.status}`);
      const j = await res.json();
      if (!Array.isArray(j) || j.length === 0) throw new Error("CoinGecko returned no markets");
      return j;
    } catch (e) {
      lastErr = e;
      if (attempt < 3) await sleep(600 * 2 ** attempt);
    }
  }
  throw lastErr;
}

function normalize(c) {
  const n = (v) => { const x = Number(v); return Number.isFinite(x) ? x : null; };
  const spark = Array.isArray(c.sparkline_in_7d?.price) ? c.sparkline_in_7d.price.filter((v) => Number.isFinite(v)) : [];
  // downsample sparkline to <=48 points for payload size
  const step = Math.max(1, Math.floor(spark.length / 48));
  return {
    id: c.id, symbol: c.symbol, name: c.name, rank: n(c.market_cap_rank),
    priceUsd: n(c.current_price), marketCapUsd: n(c.market_cap), volume24hUsd: n(c.total_volume),
    change24hPct: n(c.price_change_percentage_24h_in_currency ?? c.price_change_percentage_24h),
    change7dPct: n(c.price_change_percentage_7d_in_currency),
    athUsd: n(c.ath), athChangePct: n(c.ath_change_percentage),
    sparkline7d: spark.filter((_, i) => i % step === 0),
  };
}

export async function buildDataset({ force = false } = {}) {
  if (!hasKey()) throw new Error("No CoinGecko API key configured on the server.");
  if (!force && cache && Date.now() - cache.at < TTL_MS) return { ...cache.payload, cached: true };
  try {
    const raw = await fetchJson(URL_);
    let solanaIds = [];
    try { solanaIds = (await fetchJson(SOLANA_URL)).map((c) => c.id); } catch { /* lens degrades honestly to empty */ }
    const payload = {
      mode: "live", cached: false,
      fetchedAtUtc: new Date().toISOString(),
      source: "CoinGecko API /coins/markets (top 250 by market cap, USD)",
      coins: raw.map(normalize),
      solanaIds,
    };
    cache = { at: Date.now(), payload };
    return payload;
  } catch (e) {
    if (cache) return { ...cache.payload, cached: true, stale: true, error: String(e.message || e) };
    throw e;
  }
}
