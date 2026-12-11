// LongTail Atlas engine — pure, deterministic, shared by UI, server and tests.
// Every number derives from a measured CoinGecko markets payload; the brief
// and data card are templated from the same computed metrics, never invented.

export function num(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function quantile(sortedAsc, q) {
  if (!Array.isArray(sortedAsc) || sortedAsc.length === 0) return null;
  if (q <= 0) return sortedAsc[0];
  if (q >= 1) return sortedAsc[sortedAsc.length - 1];
  const pos = (sortedAsc.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return lo === hi ? sortedAsc[lo] : sortedAsc[lo] + (sortedAsc[hi] - sortedAsc[lo]) * (pos - lo);
}

export function summarize(values) {
  const xs = (values || []).map(num).filter((v) => v !== null).sort((a, b) => a - b);
  if (!xs.length) return { n: 0, min: null, p25: null, median: null, p75: null, p90: null, max: null, mean: null, sum: 0, stdev: null, iqr: null };
  const sum = xs.reduce((a, b) => a + b, 0);
  const mean = sum / xs.length;
  const variance = xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length;
  const p25 = quantile(xs, 0.25), p75 = quantile(xs, 0.75);
  return {
    n: xs.length, min: xs[0], max: xs[xs.length - 1], sum, mean,
    p25, median: quantile(xs, 0.5), p75, p90: quantile(xs, 0.9),
    stdev: Math.sqrt(variance), iqr: p25 === null || p75 === null ? null : p75 - p25,
  };
}

export function tierOf(coin) {
  const rank = num(coin?.rank);
  if (rank === null) return "long-tail";
  if (rank <= 10) return "majors";
  if (rank <= 100) return "mid-cap";
  return "long-tail";
}

export const TIERS = [
  { id: "majors", label: "Top-Tier Majors (rank 1–10)" },
  { id: "mid-cap", label: "Mid-Cap (rank 11–100)" },
  { id: "long-tail", label: "Long Tail (rank 101+)" },
];

export function enrich(coin) {
  const mcap = num(coin.marketCapUsd), vol = num(coin.volume24hUsd);
  return {
    ...coin,
    tier: tierOf(coin),
    velocity: mcap && mcap > 0 && vol !== null ? vol / mcap : null, // 24h volume per $1 of market cap
  };
}

export function cohortStats(coins) {
  const list = (coins || []).map(enrich);
  const totalMcap = list.reduce((a, c) => a + (num(c.marketCapUsd) ?? 0), 0);
  const totalVol = list.reduce((a, c) => a + (num(c.volume24hUsd) ?? 0), 0);
  return TIERS.map((t) => {
    const members = list.filter((c) => c.tier === t.id);
    const mcap = members.reduce((a, c) => a + (num(c.marketCapUsd) ?? 0), 0);
    const vol = members.reduce((a, c) => a + (num(c.volume24hUsd) ?? 0), 0);
    return {
      ...t,
      n: members.length,
      marketCapUsd: mcap,
      marketCapShare: totalMcap ? mcap / totalMcap : null,
      volume24hUsd: vol,
      volumeShare: totalVol ? vol / totalVol : null,
      velocity: summarize(members.map((c) => c.velocity)),
      change24h: summarize(members.map((c) => c.change24hPct)),
      change7d: summarize(members.map((c) => c.change7dPct)),
      athDrawdown: summarize(members.map((c) => c.athChangePct)),
      advancers24h: members.filter((c) => (num(c.change24hPct) ?? 0) > 0).length,
    };
  });
}

// Cumulative market-cap share by rank — the concentration curve.
export function concentrationCurve(coins) {
  const list = [...(coins || [])]
    .filter((c) => num(c.marketCapUsd) !== null)
    .sort((a, b) => (num(a.rank) ?? 1e9) - (num(b.rank) ?? 1e9));
  const total = list.reduce((a, c) => a + c.marketCapUsd, 0);
  let run = 0;
  return list.map((c, i) => {
    run += c.marketCapUsd;
    return { rank: num(c.rank) ?? i + 1, symbol: c.symbol, cumShare: total ? run / total : null };
  });
}

export function filterCoins(coins, { tier = "all", query = "", minVelocity = null, maxDrawdownPct = null, sortBy = "rank", dir = "asc" } = {}) {
  let list = (coins || []).map(enrich);
  if (tier !== "all") list = list.filter((c) => c.tier === tier);
  const q = String(query || "").trim().toLowerCase();
  if (q) list = list.filter((c) => (c.name + " " + c.symbol + " " + c.id).toLowerCase().includes(q));
  if (num(minVelocity) !== null) list = list.filter((c) => c.velocity !== null && c.velocity >= Number(minVelocity));
  if (num(maxDrawdownPct) !== null) list = list.filter((c) => num(c.athChangePct) !== null && c.athChangePct <= Number(maxDrawdownPct));
  const key = {
    rank: (c) => num(c.rank) ?? 1e18,
    marketCap: (c) => num(c.marketCapUsd) ?? -1,
    volume: (c) => num(c.volume24hUsd) ?? -1,
    velocity: (c) => c.velocity ?? -1,
    change24h: (c) => num(c.change24hPct) ?? -1e18,
    change7d: (c) => num(c.change7dPct) ?? -1e18,
    drawdown: (c) => num(c.athChangePct) ?? 1e18,
  }[sortBy] || ((c) => num(c.rank) ?? 1e18);
  list.sort((a, b) => (key(a) - key(b)) * (dir === "desc" ? -1 : 1));
  return list;
}

const CSV_COLS = ["rank", "id", "symbol", "name", "tier", "price_usd", "market_cap_usd", "volume_24h_usd", "velocity", "change_24h_pct", "change_7d_pct", "ath_usd", "ath_change_pct"];
export function csvEscape(v) {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export function toCsv(coins, provenance = {}) {
  const meta = [
    `# LongTail Atlas dataset export`,
    `# source: ${provenance.source || "CoinGecko API"}`,
    `# fetched_at_utc: ${provenance.fetchedAtUtc || ""}`,
    `# filters: ${JSON.stringify(provenance.filters || {})}`,
    `# rows: ${(coins || []).length}`,
  ];
  const rows = (coins || []).map((raw) => {
    const c = enrich(raw);
    return [c.rank, c.id, c.symbol, c.name, c.tier, c.priceUsd, c.marketCapUsd, c.volume24hUsd,
      c.velocity === null ? "" : c.velocity.toFixed(6), c.change24hPct, c.change7dPct, c.athUsd, c.athChangePct]
      .map(csvEscape).join(",");
  });
  return [...meta, CSV_COLS.join(","), ...rows].join("\n") + "\n";
}
export function toJsonExport(coins, provenance = {}) {
  return JSON.stringify({
    provenance: {
      source: provenance.source || "CoinGecko API",
      fetched_at_utc: provenance.fetchedAtUtc || null,
      filters: provenance.filters || {},
      rows: (coins || []).length,
      generator: "LongTail Atlas",
    },
    coins: (coins || []).map((raw) => {
      const c = enrich(raw);
      return {
        rank: c.rank, id: c.id, symbol: c.symbol, name: c.name, tier: c.tier,
        price_usd: c.priceUsd, market_cap_usd: c.marketCapUsd, volume_24h_usd: c.volume24hUsd,
        velocity: c.velocity, change_24h_pct: c.change24hPct, change_7d_pct: c.change7dPct,
        ath_usd: c.athUsd, ath_change_pct: c.athChangePct,
      };
    }),
  }, null, 2);
}

export function fmtUsd(v) {
  const n = num(v);
  if (n === null) return "—";
  const sign = n < 0 ? "-" : "";
  const a = Math.abs(n);
  if (a >= 1e12) return sign + "$" + (a / 1e12).toFixed(2) + "T";
  if (a >= 1e9) return sign + "$" + (a / 1e9).toFixed(2) + "B";
  if (a >= 1e6) return sign + "$" + (a / 1e6).toFixed(1) + "M";
  if (a >= 1e3) return sign + "$" + (a / 1e3).toFixed(1) + "k";
  if (a >= 1) return sign + "$" + a.toFixed(2);
  return sign + "$" + a.toPrecision(3);
}
export function fmtPct(v, digits = 1) { // v is a share 0..1
  const n = num(v);
  return n === null ? "—" : (n * 100).toFixed(digits) + "%";
}
export function fmtSignedPct(v, digits = 1) { // v already in percent units
  const n = num(v);
  return n === null ? "—" : (n > 0 ? "+" : "") + n.toFixed(digits) + "%";
}

// Deterministic editorial brief — templated strictly from computed metrics.
export function buildBrief(coins, meta = {}) {
  const list = (coins || []).map(enrich);
  const cohorts = cohortStats(list);
  const [majors, mid, tail] = cohorts;
  const totalMcap = list.reduce((a, c) => a + (num(c.marketCapUsd) ?? 0), 0);
  const totalVol = list.reduce((a, c) => a + (num(c.volume24hUsd) ?? 0), 0);
  const byVelocity = [...list].filter((c) => c.velocity !== null).sort((a, b) => b.velocity - a.velocity);
  const deepest = [...list].filter((c) => num(c.athChangePct) !== null).sort((a, b) => a.athChangePct - b.athChangePct)[0];
  const closestAth = [...list].filter((c) => num(c.athChangePct) !== null).sort((a, b) => b.athChangePct - a.athChangePct)[0];
  const when = meta.fetchedAtUtc || "measurement time";
  const lines = [];
  lines.push(`# LongTail Atlas brief — ${when}`);
  lines.push("");
  lines.push(`Universe: top ${list.length} coins by market cap (CoinGecko), combined ${fmtUsd(totalMcap)} market cap and ${fmtUsd(totalVol)} of 24h volume.`);
  lines.push("");
  lines.push(`**Concentration.** The top 10 majors hold ${fmtPct(majors.marketCapShare)} of universe market cap and ${fmtPct(majors.volumeShare)} of 24h volume. Mid-cap (11–100) holds ${fmtPct(mid.marketCapShare)} / ${fmtPct(mid.volumeShare)}; the long tail (101–${list.length}) holds ${fmtPct(tail.marketCapShare)} / ${fmtPct(tail.volumeShare)}.`);
  lines.push("");
  lines.push(`**Velocity** (24h volume per $1 of market cap, median): majors ${majors.velocity.median?.toFixed(3) ?? "—"}, mid-cap ${mid.velocity.median?.toFixed(3) ?? "—"}, long tail ${tail.velocity.median?.toFixed(3) ?? "—"}. Highest velocity in the universe: ${byVelocity[0] ? `${byVelocity[0].name} (${byVelocity[0].symbol.toUpperCase()}) at ${byVelocity[0].velocity.toFixed(2)}×` : "—"}.`);
  lines.push("");
  lines.push(`**Dispersion.** Median 24h change: majors ${fmtSignedPct(majors.change24h.median)}, mid-cap ${fmtSignedPct(mid.change24h.median)}, long tail ${fmtSignedPct(tail.change24h.median)}. Advancers in 24h: ${majors.advancers24h}/${majors.n} majors, ${mid.advancers24h}/${mid.n} mid-cap, ${tail.advancers24h}/${tail.n} long tail.`);
  lines.push("");
  lines.push(`**Drawdown from ATH** (median): majors ${fmtSignedPct(majors.athDrawdown.median)}, mid-cap ${fmtSignedPct(mid.athDrawdown.median)}, long tail ${fmtSignedPct(tail.athDrawdown.median)}. Deepest in universe: ${deepest ? `${deepest.name} at ${fmtSignedPct(deepest.athChangePct)}` : "—"}; closest to ATH: ${closestAth ? `${closestAth.name} at ${fmtSignedPct(closestAth.athChangePct)}` : "—"}.`);
  lines.push("");
  lines.push(`Source: CoinGecko API, fetched ${when}. Metrics computed by LongTail Atlas; not financial advice.`);
  return lines.join("\n") + "\n";
}

// Shareable data card as standalone SVG (downloadable; PNG via canvas in UI).
export function buildCardSvg(coins, meta = {}) {
  const list = (coins || []).map(enrich);
  const cohorts = cohortStats(list);
  const totalMcap = list.reduce((a, c) => a + (num(c.marketCapUsd) ?? 0), 0);
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const colors = ["#b33a1f", "#c98a12", "#0f6b5c"];
  let x = 60;
  const barW = 1080;
  const segments = cohorts.map((c, i) => {
    const w = Math.max(0, (c.marketCapShare ?? 0) * barW);
    const s = `<rect x="${x}" y="300" width="${w.toFixed(1)}" height="54" fill="${colors[i]}"/>`;
    x += w;
    return s;
  }).join("");
  const rows = cohorts.map((c, i) => `
    <rect x="60" y="${392 + i * 56}" width="18" height="18" fill="${colors[i]}"/>
    <text x="92" y="${407 + i * 56}" font-size="25" fill="#141310">${esc(c.label)}</text>
    <text x="1140" y="${407 + i * 56}" font-size="25" text-anchor="end" fill="#141310" font-weight="700">${fmtPct(c.marketCapShare)} mcap · ${fmtPct(c.volumeShare)} vol</text>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" font-family="Helvetica, Arial, sans-serif">
  <rect width="1200" height="630" fill="#faf7f0"/>
  <text x="60" y="84" font-size="24" letter-spacing="4" fill="#b33a1f" font-weight="700">LONGTAIL ATLAS</text>
  <text x="60" y="148" font-size="52" font-weight="700" fill="#141310">Where the market cap actually sits</text>
  <text x="60" y="200" font-size="27" fill="#3d382f">Top ${list.length} coins · ${fmtUsd(totalMcap)} combined · majors vs mid-cap vs long tail</text>
  <text x="60" y="272" font-size="22" fill="#6d675c">Share of universe market cap</text>
  ${segments}
  ${rows}
  <text x="60" y="592" font-size="20" fill="#6d675c">Data: CoinGecko API · fetched ${esc(meta.fetchedAtUtc || "")} · LongTail Atlas — not financial advice</text>
</svg>`;
}

// Solana lens: members of CoinGecko's solana-ecosystem category that fall
// inside the measured universe, compared against the universe as a whole.
// Category membership is CoinGecko's (it includes bridged assets/stablecoins
// present on Solana) — labeled as such wherever shown.
export function solanaLens(coins, solanaIds) {
  const ids = new Set(solanaIds || []);
  const list = (coins || []).map(enrich);
  const members = list.filter((c) => ids.has(c.id));
  const totalMcap = list.reduce((a, c) => a + (num(c.marketCapUsd) ?? 0), 0);
  const totalVol = list.reduce((a, c) => a + (num(c.volume24hUsd) ?? 0), 0);
  const mcap = members.reduce((a, c) => a + (num(c.marketCapUsd) ?? 0), 0);
  const vol = members.reduce((a, c) => a + (num(c.volume24hUsd) ?? 0), 0);
  return {
    n: members.length,
    marketCapUsd: mcap,
    marketCapShare: totalMcap ? mcap / totalMcap : null,
    volumeShare: totalVol ? vol / totalVol : null,
    velocity: summarize(members.map((c) => c.velocity)),
    change24h: summarize(members.map((c) => c.change24hPct)),
    athDrawdown: summarize(members.map((c) => c.athChangePct)),
    byTier: TIERS.map((t) => ({ id: t.id, n: members.filter((c) => c.tier === t.id).length })),
    top: [...members].sort((a, b) => (num(a.rank) ?? 1e9) - (num(b.rank) ?? 1e9)).slice(0, 8)
      .map((c) => ({ rank: c.rank, symbol: c.symbol, name: c.name })),
  };
}
