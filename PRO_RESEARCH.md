# Pro research · 18 December 2026

## Release evidence

[Pages](https://github.com/PropEdgeCo/Prop-Edge/actions/runs/50357538647) published 5d549811 with PRs 38 and 39. All 23 live comparisons matched the checkout byte for byte (22 shell entries including both navigation URLs, plus sw.js). SHA-256 prefixes were 4a0e38cb2159 for index.html and a9613a1e58eb for sw.js. [Main tests](https://github.com/PropEdgeCo/Prop-Edge/actions/runs/50357541964) passed 179 browser cases with retries disabled and 16 Worker cases. The smoke test used [production](https://propedgeco.github.io/Prop-Edge/) in Chromium desktop and iPhone 13 WebKit emulation. Chromium bypassed the test proxy certificate error. WebKit used normal certificate checks.

At 18:20:11 UTC the Worker listed 11 NBA fixtures and 159 player listings, 15 NFL fixtures and 503 listings. One listing per league was checked on each browser through Games, search, profile, Lab and the builder. Both added and removed a matched alternate. Counts below describe the same snapshot viewed twice. Listings can repeat.

| League | Worker offers | Alternate flags | Distinct market, book, side and cutoff | Markets rendered / returned |
|---|---:|---:|---:|---:|
| NBA | 1,243 | 959 | 1,158 | 30/30 |
| NFL | 493 | 337 | 473 | 27/27 |

This samples the filtered public feed. It cannot demonstrate complete upstream coverage, sportsbook app prefill or accuracy of every line. No wager or private endpoint was used.

## Upgrade and interface checks

Served the previous shell and its replacement under one local /Prop-Edge/ scope. Registered, saved a BUF favorite, switched builds, called registration.update(), waited for activation and reloaded. Chromium and WebKit migrated v38 → v40 and v40 → v41 with the favorite intact, 22 shell entries, no data or Worker URLs and the old cache removed. The first harness could inspect a still activating worker or reopen an old cache. Check registration state and keys before opening only the target cache. v41 uses a named cache match on reads to avoid recreating retired caches. Physical installed updates still require beta checks.

Automated screenshots and axe-core 4.10.3 WCAG A/AA tags at 390×844, 820×1180 and 1440×900 in Chromium, both leagues. Checked Home, drawer, Players, expanded Props, Game Log, Overview, Splits, Advanced, Games, Lab and Parlay. All 66 before and 66 after observations fit the page width. Both narrow Overview charts had target-size findings. After the change all 66 had zero reported violations. This samples primary views, not every disclosure, zoom level, error or interaction state. It cannot certify WCAG conformance.

| Surface | Finding and change |
|---|---|
| Home and drawer | Returning to favorites took extra navigation. Show up to three current-league shortcuts only with history or pins. Keep the full collection and device preferences in the drawer. |
| Players and profiles | Give loading feedback and preserve roster Back. Keep the main tabs large. Use the existing validated profile loader for Compare without requesting additional quotes. |
| Charts and tables | Give Overview bars 30px targets in a locally scrollable strip, keep the line chart responsive, align digits and increase row spacing. |
| Games and Parlay | Keep coverage, injury and changed-price states visible. Avoid a second dashboard or an extra builder. |
| Lab | Replace long per-market sentences with sample counts and comparable errors. No pooled result across units. |

Compare uses one league and unique directory identifiers. Choose a peer, L5/L10/L15 and venue. Apply venue before slicing each regular-season history independently. Dates can differ or cross seasons. Missing values drop from the numerator and recorded count. Zero counts. Each result reports mean, recorded count and window size. Latest game dates expose uneven histories. No rank, probability or recommendation is inferred. Only selected counting stats are compared.

The checked-in 17 December ledger has six cohorts without scored outcomes. [The scheduled job](https://github.com/PropEdgeCo/Prop-Edge/actions/workflows/forward.yml) must establish later coverage. The interface handles old and expanded summaries. Score only previously frozen estimates against eligible future records. Compare absolute errors on identical observations and show signed bias separately. Positive bias means overestimation. Delta is model MAE minus repeat-last-game MAE. Outcome fixtures in tests exercise the arithmetic only. Selection bias and repeated players prevent generalizing to bets.

## Public workflow review and free data decisions

- [PropFinder](https://propfinder.app/) emphasizes workload and matchup context. Compare opportunities beside results using consistent windows. [Outlier](https://outlier.bet/) highlights filters and injury insights. Keep the profile context open behind Compare.
- [Props.Cash](https://props.cash/) publicly describes prop discovery. Its interactive workflow was unavailable in the public text. Keep lookup and resume fast. [BettingPros](https://www.bettingpros.com/) separates analyzer, cheat sheet and accuracy tools. Make paired errors and missing samples legible in the existing Lab. No proprietary data or designs were imported.
- Differentiate through sample provenance, paired baseline reporting, the existing changed-game chart and a one-tap route back to saved research. Test whether users can explain a missing result and a changed threshold before adding more screens.
- [PropLine](https://prop-line.com/pricing) starts history and opening/closing lines at Hobby. [The Odds API](https://the-odds-api.com/historical-odds-data/) requires paid usage for historical odds. [Terms](https://prop-line.com/terms) permitting personal research do not establish redistribution rights for a public archive. Keep existing in-memory price observations separate by book, player, event, market, side and alternate threshold. Never label a first observation as an opener. No public archive, replay feed or new polling.
- [nflverse](https://nflreadr.nflverse.com/articles/nflverse_data_schedule.html) publishes in-season injuries. Preserve the existing attributed feed, 36-hour freshness limit, fixture matching and uncertainty. Depth order and previous NBA starts are historical context. [NBA](https://nba.balldontlie.io/) and [NFL](https://nfl.balldontlie.io/) tier grids exclude player injuries from Free. Keep official NBA report links. No newly verified free public redistribution right for live lineups or in-game injury news. See [sources](SOURCES.md).

## Operations and access boundaries

- No new services, credentials, trials or purchases. Worker ceiling remains two calls per five-minute slot, 576 per UTC day out of 1,000. A 100-call stop reserve leaves at most 324 theoretical additional calls before other key use. Manual checks share the quota. Do not treat the arithmetic as remaining balance. Public reads do not initiate refreshes. Keep ten-minute expiry and pregame checks.
- Release the decoded event buffer before yielding. Serialize each cache row once and reject over 1,850,000 UTF-8 bytes within the atomic transaction. Load independent NFL roster and schedule files concurrently on the client. No increased polling. 17 local Worker tests passed. No live heap reduction, billing statement, latency percentile or deployment revision inferred from local results.
- [Private beta](PRIVATE_BETA.md) requires approved deployment and real phones. After approval repeat the asset and migration checks, verify both league paths and inspect Cloudflare CPU, memory failures, SQLite writes, requests and free plan usage. Roll back through a reviewed revert with a fresh shell version and restore the prior Worker version separately. Preserve device data and the frozen ledger.
- Keep saved preferences local and public research independent of identity. If monetization is approved later, map capabilities to existing boundaries (profile history, comparison, forward summaries and normalized quote reads). Enforce any future restricted capability in an authenticated Worker before retrieval and caching. Pages assets and local preferences cannot enforce access. Isolate private responses from public caches, require explicit consent for any sync, recheck provider commercial rights and run public-path parity and cross-account isolation tests before activation. No accounts, paywalls, analytics SDKs or billing code in this change.

## Extended inspection and ledger rehearsal

Another 54 Chromium observations covered roster, comparison picker and table, shortcuts, coverage, expanded injury reports, snapshots, Lab results and beta help for both sports at 320, 820 and 1440 px. The initial scan found a long report list lacking keyboard access and a partially occluded game link under the sticky header. The report is now a named keyboard region. PageDown advanced the list on Chromium and iPhone WebKit. The repeat scan found no overflow and 53 clean states. A desktop link can still be clipped partway through scrolling while Snapshots is open. The focused-link check moved the affected target from y=45 to y=421 below the 80px header and returned no axe findings. Test real screen reader focus and enlarged text before sign-off.

Ran scripts/forward.js for 18 December on an isolated copy of data/forward.json using the public records in 5d549811. No write to the production ledger. Verified the resulting 12-cohort summary in the candidate Lab. Six markets had no scored observations yet. All 140 scored player-market records were for 17 December. These are correlated observations on a single date and do not demonstrate predictive accuracy. Each error below is in that market’s units.

| Market | Scored | Model MAE | Repeat-last MAE |
|---|---:|---:|---:|
| NFL receiving yards | 14 | 22.13 | 27.36 |
| NFL rushing yards | 7 | 11.46 | 13.43 |
| NFL passing yards | 2 | 77.50 | 64.50 |
| NBA points | 40 | 5.15 | 4.95 |
| NBA rebounds | 39 | 2.12 | 2.51 |
| NBA assists | 38 | 1.64 | 1.68 |

The manual coverage workflow permits four runs per UTC day. Each full run makes one catalog and one bulk call per league. That is at most 16 additional requests for a combined configured maximum of 592 if both workflows run at their caps. Other uses of the same key are outside this count.
