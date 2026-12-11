# LongTail Atlas — Analytics · Data · Media

An observatory of crypto market structure built on live CoinGecko data:
how market cap and volume concentrate across **Top-Tier Majors (rank 1–10)**,
**Mid-Cap (11–100)** and the **Long Tail (101–250)**, how fast each cohort
turns over (velocity), how dispersed returns are, and how far each cohort
sits below its all-time high — with the full dataset open for download and a
deterministic editorial brief generated from the same measured numbers.

![LongTail Atlas live](docs/screenshot-live.png)

## The three pillars

1. **Analytics** — cohort cards (market-cap share, volume share, median
   velocity, 24h/7d dispersion IQR, median ATH drawdown, advancers), a
   cumulative concentration curve, a size-vs-velocity scatter, and a
   **Solana lens**: members of CoinGecko's `solana-ecosystem` category inside
   the universe, compared against the whole (membership is CoinGecko's and
   includes bridged assets/stablecoins present on Solana — labeled in the UI).
2. **Data** — filterable/sortable dataset table (tier, search, minimum
   velocity, ATH-drawdown ceiling) with one-click CSV/JSON export carrying
   provenance: source, `fetched_at_utc`, and the exact filters applied.
3. **Media** — deterministic editorial brief (copy to clipboard or download
   Markdown) and a shareable data card (downloadable SVG/PNG), both templated
   strictly from the computed metrics — no freehand numbers.

## Run it

Node ≥ 20, zero dependencies:

```bash
git clone https://github.com/Rujekk/tailatlas-media
cd tailatlas-media
cp .env.example .env   # set COINGECKO_API_KEY (Analyst plan or above)
npm start              # http://localhost:8793
npm test               # offline unit tests
```

Without a key the UI runs on a dated real-data snapshot, badged
**CACHED SNAPSHOT**. With a key it measures live on load (5-minute server
cache, exponential backoff on rate limits, stale cache badged if CoinGecko
fails) and shows a **LIVE** badge. One-click deploy configs for
Vercel/Railway/Render are included; set `COINGECKO_API_KEY` in the platform
env — the key is only ever read server-side.

Demo (labeled snapshot): https://rujekk.github.io/tailatlas-media/

## How CoinGecko API is used

Server-side calls to `https://pro-api.coingecko.com/api/v3` with
`x-cg-pro-api-key` (the key never reaches the browser):

| Endpoint | Feeds |
|---|---|
| `GET /coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&price_change_percentage=24h,7d&sparkline=true` | The measured universe: price, market cap, 24h volume, 24h/7d change, ATH + drawdown, 7d sparklines |
| `GET /coins/markets?category=solana-ecosystem&per_page=250` | Solana-ecosystem membership for the Solana lens |

Attribution to the CoinGecko API is shown in the UI footer and on the data
card. Cohort definitions, velocity and briefs are LongTail Atlas methodology
over CoinGecko fields — not a CoinGecko rating, not financial advice.

## Solana integration

The Solana lens measures the ecosystem's footprint inside the top-250
universe: member count by cohort, market-cap and volume share, median
velocity/drawdown, and largest members — all from CoinGecko's official
`solana-ecosystem` category, with the bridged-asset/stablecoin caveat stated
wherever the numbers appear. Read-only analytics: no wallet connection, no
signing, no custody.

## Methodology & limits

- **Universe** is the top 250 coins by market cap; "long tail" means ranks
  101–250 of that universe. Coins beyond rank 250 are outside the
  measurement, stated plainly in the UI.
- **Velocity** = 24h volume ÷ market cap. **Dispersion** = IQR of percentage
  changes. **Drawdown** = CoinGecko `ath_change_percentage`.
- The brief and card are deterministic templates over computed metrics; unit
  tests assert the brief's figures match raw computation (parity test).

## Architecture

- `lib/atlas.js` — pure engine (cohort analytics, concentration curve,
  filtering, CSV/JSON exporters, brief generator, SVG card), shared by UI,
  server and tests.
- `lib/coingecko.js` — server dataset builder with TTL cache + backoff.
- `server.js` — zero-dependency Node server; `api/` holds Vercel adapters.
- `public/index.html` — editorial UI; `public/snapshot.json` — dated
  real-data snapshot for static hosting (`npm run snapshot` refreshes it).

Built 11 Dec 2026 for the CoinGecko × Superteam Long Tail hackathon,
Analytics, Data & Media track.
