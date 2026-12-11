// LongTail Atlas unit tests — deterministic, offline.
import assert from "node:assert/strict";
import { quantile, summarize, tierOf, enrich, cohortStats, concentrationCurve, filterCoins, toCsv, toJsonExport, csvEscape, buildBrief, buildCardSvg, solanaLens, fmtUsd, fmtPct } from "../lib/atlas.js";

let passed = 0;
const t = (name, fn) => { fn(); passed++; console.log("ok -", name); };

const coin = (rank, over = {}) => ({
  id: "c" + rank, symbol: "c" + rank, name: "Coin " + rank, rank,
  priceUsd: 1, marketCapUsd: 1000 / rank, volume24hUsd: 100 / rank,
  change24hPct: rank % 2 ? 2 : -3, change7dPct: -5, athUsd: 4, athChangePct: -75,
  sparkline7d: [1, 2, 3], ...over,
});
const universe = Array.from({ length: 250 }, (_, i) => coin(i + 1));

t("quantile interpolates and clamps", () => {
  assert.equal(quantile([1, 2, 3, 4], 0.5), 2.5);
  assert.equal(quantile([1, 2, 3, 4], 0), 1);
  assert.equal(quantile([1, 2, 3, 4], 1), 4);
  assert.equal(quantile([], 0.5), null);
});
t("summarize handles empty/invalid", () => {
  const s = summarize([null, "x", undefined]);
  assert.equal(s.n, 0); assert.equal(s.median, null); assert.equal(s.sum, 0);
  const s2 = summarize([1, 2, 3, 4]);
  assert.equal(s2.mean, 2.5); assert.ok(s2.stdev > 1.1 && s2.stdev < 1.2); assert.equal(s2.iqr, 1.5);
});
t("tiers by rank", () => {
  assert.equal(tierOf({ rank: 1 }), "majors");
  assert.equal(tierOf({ rank: 10 }), "majors");
  assert.equal(tierOf({ rank: 11 }), "mid-cap");
  assert.equal(tierOf({ rank: 100 }), "mid-cap");
  assert.equal(tierOf({ rank: 101 }), "long-tail");
  assert.equal(tierOf({ rank: null }), "long-tail");
});
t("velocity = volume/mcap, null-safe", () => {
  assert.equal(enrich(coin(1)).velocity, 0.1);
  assert.equal(enrich(coin(1, { marketCapUsd: 0 })).velocity, null);
  assert.equal(enrich(coin(1, { volume24hUsd: null })).velocity, null);
});
t("cohort shares sum to 1 and counts split 10/90/150", () => {
  const cs = cohortStats(universe);
  assert.deepEqual(cs.map(c => c.n), [10, 90, 150]);
  const sum = cs.reduce((a, c) => a + c.marketCapShare, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9);
  assert.ok(cs[0].marketCapShare > cs[2].marketCapShare);
});
t("cohortStats empty universe", () => {
  const cs = cohortStats([]);
  assert.equal(cs[0].n, 0); assert.equal(cs[0].marketCapShare, null);
});
t("concentration curve monotonic, ends at 1", () => {
  const curve = concentrationCurve(universe);
  assert.equal(curve.length, 250);
  assert.ok(Math.abs(curve[249].cumShare - 1) < 1e-9);
  for (let i = 1; i < curve.length; i++) assert.ok(curve[i].cumShare >= curve[i - 1].cumShare);
});
t("filter by tier/query/velocity/drawdown + sort", () => {
  assert.equal(filterCoins(universe, { tier: "majors" }).length, 10);
  assert.equal(filterCoins(universe, { query: "coin 249" }).length, 1);
  assert.equal(filterCoins(universe, { minVelocity: 0.2 }).length, 0);
  assert.equal(filterCoins(universe, { maxDrawdownPct: -80 }).length, 0);
  const desc = filterCoins(universe, { sortBy: "marketCap", dir: "desc" });
  assert.equal(desc[0].rank, 1);
  assert.equal(filterCoins([], {}).length, 0);
  assert.equal(filterCoins(null, {}).length, 0);
});
t("csv escaping + provenance header", () => {
  assert.equal(csvEscape('a,"b"\nc'), '"a,""b""\nc"');
  const csv = toCsv([coin(1, { name: 'Weird, "Coin"' })], { source: "CoinGecko API", fetchedAtUtc: "2026-12-11T00:00:00Z", filters: { tier: "all" } });
  assert.ok(csv.includes("# fetched_at_utc: 2026-12-11T00:00:00Z"));
  assert.ok(csv.includes('"Weird, ""Coin"""'));
  assert.ok(csv.trimEnd().split("\n").length >= 7);
});
t("json export provenance + rows", () => {
  const j = JSON.parse(toJsonExport(universe.slice(0, 3), { fetchedAtUtc: "T", filters: { tier: "majors" } }));
  assert.equal(j.provenance.rows, 3);
  assert.equal(j.provenance.fetched_at_utc, "T");
  assert.equal(j.coins[0].tier, "majors");
  assert.equal(j.coins[0].velocity, 0.1);
});
t("brief numbers match raw computation (parity)", () => {
  const brief = buildBrief(universe, { fetchedAtUtc: "2026-12-11T00:00:00Z" });
  const cs = cohortStats(universe);
  assert.ok(brief.includes(fmtPct(cs[0].marketCapShare)), "majors share in brief");
  assert.ok(brief.includes(fmtPct(cs[2].volumeShare)), "tail volume share in brief");
  assert.ok(brief.includes("top 250 coins"));
  assert.ok(brief.includes("2026-12-11T00:00:00Z"));
  assert.ok(!brief.includes("NaN") && !brief.includes("undefined"));
});
t("brief empty state", () => {
  const brief = buildBrief([], { fetchedAtUtc: "T" });
  assert.ok(!brief.includes("NaN"));
});
t("card svg contains shares, attribution, timestamp", () => {
  const svg = buildCardSvg(universe, { fetchedAtUtc: "2026-12-11T00:00:00Z" });
  const cs = cohortStats(universe);
  assert.ok(svg.startsWith("<svg"));
  assert.ok(svg.includes(fmtPct(cs[0].marketCapShare)));
  assert.ok(svg.includes("CoinGecko API"));
  assert.ok(svg.includes("2026-12-11T00:00:00Z"));
});
t("fmtUsd scales", () => {
  assert.equal(fmtUsd(1.5e12), "$1.50T");
  assert.equal(fmtUsd(2.5e9), "$2.50B");
  assert.equal(fmtUsd(null), "—");
  assert.equal(fmtUsd(0.000123), "$0.000123");
});

t("solana lens membership + shares", () => {
  const lens = solanaLens(universe, ["c1", "c2", "c150", "not-in-universe"]);
  assert.equal(lens.n, 3);
  assert.ok(lens.marketCapShare > 0 && lens.marketCapShare < 1);
  assert.deepEqual(lens.byTier.map(x => x.n), [2, 0, 1]);
  assert.equal(solanaLens(universe, []).n, 0);
  assert.equal(solanaLens([], ["c1"]).marketCapShare, null);
});
console.log(`\n${passed} tests passed`);
