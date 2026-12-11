# LongTail Atlas — Superteam submission packet (Long Tail, Analytics, Data & Media track)

> Prepared 11 Dec 2026. Submit via the Analytics, Data & Media track listing
> before **15 Dec 2026 23:59 UTC** (16 Dec 07:59 WITA). One project per track;
> this is a distinct project from any other entry.

## Paste-ready fields

**Link to Your Submission:** https://github.com/Rujekk/tailatlas-media

**Tweet Link:** (leave blank unless a build-in-public post is made)

**Public GitHub repository:** https://github.com/Rujekk/tailatlas-media

**Demo video:** PLACEHOLDER — upload `docs/demo.mp4` (53s, live run) to YouTube
(unlisted is fine) and paste the link here before submitting.

**Project name and one-line pitch:** LongTail Atlas — an analytics, data and
media observatory of crypto market structure: majors vs mid-cap vs long-tail
concentration, velocity, dispersion and ATH drawdown from live CoinGecko
data, with an open filterable dataset and a deterministic editorial brief
generated from the measured numbers.

**What role does CoinGecko API play:** CoinGecko data is the entire product.
Server-side pro-api.coingecko.com calls (key never in browser):
/coins/markets top-250 by market cap with 24h/7d change and 7d sparklines
(price, market cap, volume, ATH drawdown), plus the solana-ecosystem
category for the Solana lens. Every chart, cohort statistic, dataset row,
brief sentence and data-card figure is computed in the open from that
payload — exports carry provenance (source, fetched_at_utc, filters), and
unit tests assert the generated brief's numbers match raw computation.
Attribution in UI footer and on the card; cohort methodology is ours over
CoinGecko fields, labeled not a CoinGecko rating.

**How does your project use Solana:** A dedicated Solana lens measures the
ecosystem's footprint inside the top-250 universe using CoinGecko's official
solana-ecosystem category: 69 of 250 coins at measurement time (3 majors, 24
mid-cap, 42 long tail) holding 18.6% of universe market cap and 54.6% of 24h
volume, with median velocity/drawdown and largest members — caveated in the
UI that category membership includes bridged assets and stablecoins present
on Solana. Read-only analytics: no wallet connection, no signing.

**Team members' X handles:** @Rujekkkk

**Any feedback on building with CoinGecko API:** /coins/markets with
price_change_percentage and sparkline in one call is excellent for analytics
products. Two wishes: a category-membership flag directly on markets rows
(today the Solana lens needs a second category call and an id join), and
typed example responses per endpoint — field shapes took probing.

**Anything Else:** Live demo (clearly labeled CACHED SNAPSHOT of real data —
static hosting has no API server; full live mode runs locally in under a
minute with your own key, zero dependencies, one-click Vercel/Railway/Render
configs in repo): https://rujekk.github.io/tailatlas-media/

## Checklist before 15 Dec 2026 23:59 UTC

- [x] Repo public, README with setup + env.example + CoinGecko/Solana sections
- [x] Demo live on GitHub Pages, snapshot labeled, no key in public bundle
- [x] Unit tests pass (`npm test`, 15 tests)
- [x] Live end-to-end verified (cohorts → concentration → scatter → filter → CSV/JSON export → brief → card SVG/PNG)
- [x] Demo video recorded from live run (`docs/demo.mp4`, 53s)
- [ ] Upload demo video to YouTube, paste link into the form field above
- [ ] Join Long Tail + Analytics, Data & Media listing on Superteam (login)
- [ ] Paste fields, tick confirmation, submit before 15 Dec 2026 23:59 UTC
