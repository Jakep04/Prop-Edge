# Research and release audit · December 18, 2026

[Seven-day protocol](PRIVATE_BETA.md) · [Provider and domain comparison](BUDGET.md) · [Implementation PR](https://github.com/PropEdgeCo/Prop-Edge/pull/38)

## Production and release order

[PR 36](https://github.com/PropEdgeCo/Prop-Edge/pull/36) reached main at 14:00:04 UTC. [PR 37](https://github.com/PropEdgeCo/Prop-Edge/pull/37) landed at 14:00:13 UTC on the already merged research branch. This explains why both PRs were marked merged while Pages lacked the second set of changes. The release candidate incorporates the latter merge commit 69a2eac3. The two 3.0 PRs independently target main.

The [successful Pages deployment](https://github.com/PropEdgeCo/Prop-Edge/actions/runs/50348586691) was checked against d09526fa. The live root, index and every other installed URL plus sw.js matched their repository bytes in 21 checks. SHA-256 prefixes were 014418952baa for the homepage and 05f8550cb0af for sw.js. Both browser sessions reported active prop-edge-v38.

| Worker snapshot UTC | League | Sampled rows | Alternate rows | Distinct client quotes | Sampled profile and builder markets |
|---|---|---:|---:|---:|---:|
| 17:45:11 | NFL | 495 | 339 | 476 | 27/27 |
| 17:45:11 | NBA | 1,264 | 964 | 1,181 | 29/29 |

One listing per league on the live site, repeated with desktop Chromium and iPhone 13 WebKit emulation. Both reached historical research and added and removed a matched alternate. No horizontal overflow in the sampled profile and builder. Chromium ignored proxy certificate errors in the test environment. WebKit used normal certificate checks. Earlier at 14:05:11 the sampled catalogs contained 28 NFL and 30 NBA markets. The changing totals do not establish full coverage, uniqueness of players or missing prices. Public endpoints do not establish the deployed Worker source revision, account usage or billing status.

After review and merge of the app PR, repeat those checks on the new Pages SHA. Verify v40 after a controlled reload of a previously installed browser, install assets, cross-league navigation, stale quotes, saved slips, provider rejection and no cached data responses. Inspect the next scheduled forward run for 12 cohorts. Revert the app merge through review if migration fails. Keep the ledger intact. Do not publish new data snapshots from a developer machine.

## Gap audit

Only public product descriptions, navigation and documentation were used. No paid interface, private dataset or competitor code was used.

| Reference | Public signal | PropEdge decision |
|---|---|---|
| [PropFinder](https://propfinder.app/) | Weekly usage and matchup research | Existing team sheets stay. Bring workload to the selected prop window with a separate sample count for each stat. |
| [Outlier](https://outlier.bet/) | Filters, player and injury insights | Remember disclosure depth. Link the existing report to the prop. Suppress unconfirmed statuses and avoid projecting missed minutes. |
| [Props.Cash](https://props.cash/) | Multi-sport prop analysis in public metadata. The interactive app required JavaScript. | Retain the existing cross-sport finder and shared mobile chart. Label sample exclusions and unfamiliar terms. No claims about gated features. |
| [BettingPros](https://www.bettingpros.com/) | Separate analyzer, cheat sheet and accuracy navigation | Link Games coverage to existing Lab outcomes. Distinguish frozen results from historical replay. Keep the five-item navigation. |

## Research boundaries

- Use the market’s existing eligible regular-season window. Filter by venue before lookback. A missing stat is excluded, a recorded zero stays. The previous comparison is the preceding set of matching games, possibly shorter. No opponent sample means a dash.
- Player workload uses observed shot attempts, free throws, pass attempts, carries, targets and available red-zone carries. They are opportunities, not possession usage percentages. Do not infer minutes, health, expected playing time or position-specific defensive ranks.
- Opponent defense uses season-wide points conceded or gross passing and rushing yards allowed. NFL team records lack per-game dates. They cannot support historical as-of defensive backtests. The player panel only considers a matched upcoming fixture by schedule day. The NFL designation requires the same player, team and fixture in a report less than 36 hours old. NBA links go to official reports. Missing reports never mean healthy.
- As documented in [SOURCES.md](SOURCES.md), NFL team and player data use nflverse CC BY 4.0 releases and the NBA archive carries a distributor CC0 declaration. Existing schedule and PFR-origin snap rights still require review. New workload metrics omit snaps. Do not assume these declarations confer blanket upstream rights.
- Existing in-memory price tracking compares subsequent valid observations for the same event, player, market, book and side. Alternate thresholds are kept separate. The prior sample is not an opening quote. Neither paid history nor an archive of provider responses was added. See the [budget investigation](BUDGET.md).
- The coverage dashboard counts validated upcoming catalog fixtures, player listings and prices loaded in the current browser session. Provider delays, disabled preview origins, stale timestamps and available player quotes are separate questions. The newest loaded timestamp does not date every quote.

## Forecast audit

Each replay predicts a recorded target with the mean of the five preceding observations. The model is retained only after at least ten eligible prior walk-forward errors and lower historical mean absolute error than repeating the last observation. Published cohorts are selective. Player observations overlap and are not independent. There is no forecast of a bet winning.

Run node scripts/validate.js on the app candidate using the data at d09526fa. Errors are in each market's units. Do not pool across units. The last two columns are from running scripts/forward.js on a private working copy of the original ledger on December 18. They do not describe published results. Repeating the isolated run produced identical SHA-256 hashes for both generated files. New markets begin tracking prospectively with zero backfilled outcomes.

| Market | Replay n | Replay MAE / previous | Frozen n | Frozen MAE / previous |
|---|---:|---:|---:|---:|
| NFL receiving yards | 2,075 | 19.635 / 24.618 | 14 | 22.13 / 27.36 |
| NFL rushing yards | 1,403 | 12.959 / 15.252 | 7 | 11.46 / 13.43 |
| NFL passing yards | 268 | 58.551 / 73.131 | 2 | 77.50 / 64.50 |
| NFL targets | 2,003 | 1.858 / 2.270 | 0 | — |
| NFL receptions | 1,975 | 1.492 / 1.800 | 0 | — |
| NFL carries | 1,318 | 2.206 / 2.534 | 0 | — |
| NBA points | 7,627 | 4.957 / 5.974 | 40 | 5.15 / 4.95 |
| NBA rebounds | 7,558 | 1.991 / 2.452 | 39 | 2.12 / 2.51 |
| NBA assists | 7,382 | 1.467 / 1.756 | 38 | 1.64 / 1.68 |
| NBA threes | 6,599 | 1.071 / 1.223 | 0 | — |
| NBA field goal attempts | 7,574 | 2.900 / 3.469 | 0 | — |
| NBA turnovers | 7,324 | 0.991 / 1.196 | 0 | — |

The published December 17 summary had no scored observations. The dry run scored 140, with 980 cumulative exclusions. Passing yards and points missed by more than the baseline. Treat every result as preliminary. Same-day targets and late backfills are excluded. A next recorded observation is not always the next scheduled game. The additional bias measure is the average estimate minus actual. A positive number means overestimation. Closer counts exclude ties.

## Candidate checks

The local beta3 and tracker suite passed 26 project cases. Three additional desktop PropLine tests and 16 Worker tests passed. Automated axe-core 4.10.3 scans at 320px on Home, Players, expanded Advanced profile, Games coverage, Lab and Parlay returned no flagged violations for the selected WCAG A/AA rules through 2.2. This does not establish formal compliance. Test screen readers, larger text and physical installation during the beta.
