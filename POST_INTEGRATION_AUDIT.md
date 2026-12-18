# PropEdge post-integration audit • 18 December 2026 UTC

Scope covers [merged PR 33](https://github.com/PropEdgeCo/Prop-Edge/pull/33), the public [Pages site](https://propedgeco.github.io/Prop-Edge/) and [Worker](https://propedge-api-sky-f722.db59th5d46.workers.dev/health). The new code requires a separate Worker rollout. All live UI observations refer to PR 33. No changes to DNS, billing, Pages or production Worker were made during this audit.

## 1. Free market inventory

Checked [OpenAPI](https://prop-line.com/openapi.json), [market definitions](https://prop-line.com/docs), [free pricing](https://prop-line.com/pricing) and [terms](https://prop-line.com/terms). The key-authenticated [measurement run](https://github.com/PropEdgeCo/Prop-Edge/actions/runs/50191127424) used coverage/markets with days=7 and periods=true then sport odds with period=all and max_age=600. The directory looks back six hours for recently delivered markets, refreshes roughly every ten minutes and includes games in progress. It cannot establish all-time availability or price freshness. The first exploratory NBA query across all discovered non-fantasy player keys returned [HTTP 400](https://github.com/PropEdgeCo/Prop-Edge/actions/runs/50189978958). The bounded allowlist then returned HTTP 200 for both leagues on three checks.

The player catalog went from 25 to 33 NFL keys and 18 to 37 NBA keys. The inventory below covers every observed player_ key. Standard and alternate lines use the same key. Market identity includes period. Keep N+ as N+ and binary selections as Yes or No. For integer outcomes only, internal grading uses the boundary half a unit below the rung. Half-sack milestones cannot use this rule. Period prices never use full-game logs.

The single-player model cannot safely encode drive IDs, two-player opponents or race targets. Fantasy multipliers lack conventional prices. Those families remain excluded, along with team outcomes, team-first scorer lists that require a separate team-specific settlement context, unknown books, exchanges and restricted books. Numeric outcomes need verified Over/Under shapes. Null-point lists need a recognized binary or threshold key or explicit N+ text. No general free entitlement is inferred from a directory listing.

## 2. In-game availability

The free response included 32,761 NBA in-play outcomes across two events and no NFL in-play sample. These are raw counts before licensing filters. The app stops prices at kickoff. Polling both sports every minute would cost 2,880 calls per day against 1,000 free. The two five-minute pregame sweeps cannot establish actionable live freshness, continued availability or a reliable game clock. Faster limited windows would require a separate time budget, live suspension checks and separate settlement rules. No in-play picks are enabled.

## 3. Identity and schedule

The match requires league, Eastern date, home and away teams, one fixture, one eligible player and consistent team evidence. Primary event times must agree within fifteen minutes. The provider's player ID is not assumed to equal a local ID. Ambiguous trades, unmatched names, duplicate fixtures and old listings fail closed. A missing suffix can match only with a unique team-confirmed candidate and no conflicting inactive exact name. This recovered 1,978 NFL and 169 NBA candidate outcomes before deduplication. No zero-history NBA recovery was observed. The new code supports a current zero-game listing with explicit team evidence and preserves its priced profile. No rookie history is inferred.

The run excluded 57,240 NFL team conflicts, 939 inactive or outdated name matches and 10,763 unresolved names. NBA had 1,044 unresolved names. These count outcomes, not unique players. The conflicts include names on a fixture team whose team does not match the provider's team field. The cause of the discrepancy remains unresolved. No player-level crosswalk or independent transaction feed was established. No fixture mismatch counter fired on eligible events in this sample.

## 4. Coverage funnel

| Stage | NFL | NBA |
|---|---:|---:|
| Observed player keys | 38 | 54 |
| Keys requested and returned | 33 | 37 |
| Received outcomes for requested keys | 239,145 | 93,947 |
| Accepted after normalization | 53,129 | 34,516 |
| Rejected or collapsed | 186,016 | 59,431 |
| Accepted market and period combinations | 69 | 30 |
| Alternate outcomes, including milestones | 32,400 | 24,114 |
| Milestones | 22,822 | 22,496 |
| Binary outcomes | 10,259 | 648 |
| Fixtures / player listings | 16 / 476 | 8 / 115 |
| PR 33 production sample, one player per sport | 140 offers / 4 stats | 60 offers / 9 stats |

The production counts are from two independent browser sessions displaying the same player sample, taken before the expanded query. They are not a conversion rate. The new worker has not been deployed. A full live display census would require enumerating the public board and could exceed the allowed end-user purpose. The player view filters again for availability, age, changed fixtures and primary duplicates. Counts exclude historical-only stats. Remaining includes unapproved books, started or stale markets, unsupported shapes, unmatched records and conflicts. The rows below combine periods and equivalent fixed-rung keys. No raw quotes are included.

### NFL provider inventory

38 player keys in the seven-day directory. 33 requested. Excluded player keys include `drive_pass_yds`, `drive_reception_yds`, `drive_receptions`, `drive_rush_yds`, `drive_td`.

| Provider keys without player_ | App market | Received | Accepted | Remaining |
|---|---|---:|---:|---:|
| 1st_td | 1st_td | 9560 | 2088 | 7472 |
| 2plus_td | 2plus_td | 5186 | 1306 | 3880 |
| 3plus_td | 3plus_td | 2988 | 695 | 2293 |
| 4plus_td | 4plus_td | 10 | 6 | 4 |
| anytime_td | anytime_td | 20585 | 5136 | 15449 |
| pass_attempts | attempts | 5765 | 1537 | 4228 |
| rush_attempts | carries | 5750 | 1193 | 4557 |
| pass_completions | completions | 4991 | 1159 | 3832 |
| assists | def_assists | 532 | 27 | 505 |
| defensive_interceptions | def_interceptions | 105 | 0 | 105 |
| sacks | def_sacks | 528 | 0 | 528 |
| solo_tackles | def_tackles_solo | 715 | 38 | 677 |
| extra_points_made | extra_points_made | 472 | 107 | 365 |
| field_goals_made | field_goals_made | 1370 | 187 | 1183 |
| fumbles_lost | fumbles_lost | 151 | 0 | 151 |
| kicking_points | kicking_points | 1420 | 166 | 1254 |
| last_td | last_td | 1900 | 1028 | 872 |
| longest_completion | longest_completion | 1411 | 144 | 1267 |
| reception_longest | longest_reception | 10743 | 1580 | 9163 |
| rush_longest | longest_rush | 2616 | 253 | 2363 |
| pass_interceptions | passing_interceptions | 1437 | 302 | 1135 |
| pass_rush_reception_tds | passing_rushing_receiving_tds | 4 | 0 | 4 |
| pass_rush_yds | passing_rushing_yards | 6315 | 1493 | 4822 |
| pass_tds | passing_tds | 4168 | 856 | 3312 |
| pass_yds | passing_yards | 16741 | 3572 | 13169 |
| reception_tds | receiving_tds | 1648 | 280 | 1368 |
| reception_yds | receiving_yards | 62223 | 14932 | 47291 |
| receptions | receptions | 32296 | 7156 | 25140 |
| rush_reception_yds | rushing_receiving_yards | 7935 | 1673 | 6262 |
| rush_tds | rushing_tds | 762 | 86 | 676 |
| rush_yds | rushing_yards | 26978 | 6078 | 20900 |
| tackles_assists | tackles_assists | 1036 | 51 | 985 |
| reception_targets | targets | 804 | 0 | 804 |

Accepted period variants include 1st_td_h2, anytime_td_h1, anytime_td_h2, anytime_td_q1, anytime_td_q2, anytime_td_q3, anytime_td_q4, attempts_h1, attempts_q1, carries_h1, carries_q1, completions_h1, completions_q1, passing_tds_h1, passing_tds_q1, passing_yards_h1, passing_yards_h2, passing_yards_q1, passing_yards_q2, passing_yards_q3, passing_yards_q4, receiving_yards_h1, receiving_yards_h2, receiving_yards_q1, receiving_yards_q2, receiving_yards_q3, receiving_yards_q4, receptions_h1, receptions_h2, receptions_q1, receptions_q2, receptions_q3, receptions_q4, rushing_receiving_yards_h1, rushing_receiving_yards_q1, rushing_yards_h1, rushing_yards_h2, rushing_yards_q1, rushing_yards_q2, rushing_yards_q3, rushing_yards_q4.

### NBA provider inventory

54 player keys in the seven-day directory. 37 requested. Excluded player keys include `fantasy_score`, `h2h_assists`, `h2h_assists_spread`, `h2h_assists_total`, `h2h_points`, `h2h_points_spread`, `h2h_points_total`, `h2h_rebounds`, `h2h_rebounds_spread`, `h2h_rebounds_total`, `h2h_threes`, `h2h_threes_spread`, `h2h_threes_total`, `race_to_assists`, `race_to_points`, `race_to_rebounds`, `race_to_threes`.

| Provider keys without player_ | App market | Received | Accepted | Remaining |
|---|---|---:|---:|---:|
| assists | assists | 9150 | 3347 | 5803 |
| blocks | blocks | 2304 | 666 | 1638 |
| defensive_rebounds | defensive_rebounds | 30 | 0 | 30 |
| double_double | double_double | 773 | 320 | 453 |
| field_goals_attempted | field_goal_attempts | 235 | 180 | 55 |
| field_goals_made | field_goals | 35 | 0 | 35 |
| first_basket | first_basket | 225 | 108 | 117 |
| first_field_goal | first_field_goal | 188 | 88 | 100 |
| free_throws_attempted | free_throw_attempts | 206 | 180 | 26 |
| free_throws_made | free_throws | 219 | 156 | 63 |
| most_assists | most_assists | 33 | 9 | 24 |
| most_points | most_points | 41 | 14 | 27 |
| most_pra | most_pra | 37 | 12 | 25 |
| most_rebounds | most_rebounds | 39 | 13 | 26 |
| most_threes | most_threes | 37 | 13 | 24 |
| offensive_rebounds | offensive_rebounds | 55 | 0 | 55 |
| points_2plus, points_4plus, points_6plus, points_8plus, points_10plus, points_12plus, points_15plus, points | points | 19111 | 7428 | 11683 |
| points_assists | points_assists | 7387 | 2668 | 4719 |
| points_rebounds | points_rebounds | 8741 | 3136 | 5605 |
| points_rebounds_assists | points_rebounds_assists | 10384 | 3520 | 6864 |
| rebounds | rebounds | 12334 | 4453 | 7881 |
| rebounds_assists | rebounds_assists | 6278 | 2440 | 3838 |
| steals | steals | 3819 | 1235 | 2584 |
| blocks_steals | steals_blocks | 1893 | 566 | 1327 |
| threes_attempted | three_attempts | 463 | 250 | 213 |
| threes | threes | 8322 | 2955 | 5367 |
| triple_double | triple_double | 164 | 71 | 93 |
| turnovers | turnovers | 1001 | 352 | 649 |
| twos_attempted | twos_attempted | 221 | 180 | 41 |
| twos_made | twos_made | 222 | 156 | 66 |

Accepted period variants include assists_q1, points_q1, rebounds_q1.

## 5. Automatic research

The lab loads league-specific local player files, validates the NBA row count or NFL ID, season and retrieval date, and uses regular-season records. It shows the mean of available values in the last ten games with the actual denominator. The experimental five-game estimate requires five complete recent games, at least ten walk-forward tests, current-season evidence and lower absolute error than the last-game benchmark. A missing or withheld projection stays separate from the book and the optional manual calculator. NBA doubles need all five component stats. Two-point makes and attempts require both component values. No period or scorer history is derived from full-game totals. Historical inputs remain the existing nflverse and Eoin A. Moore NBA datasets.

## 6. Slips and handoff

Selection changes retain book, event, player, stat, period, format, side and price. The UI exposes a priced-stat jump menu, an explicit player retry, side and alternate controls and a single-stat replacement path. The existing verified-link pathway remains isolated. The official GET /v1/bet-links/parlay describes one to twelve outcome IDs at a single supported book on every tier. It requires IDs from includeBookIds=true. We did not enable arbitrary visitor-triggered provider requests or store these IDs. PropLine-only picks therefore have no verified multi-leg handoff. A review link requires separate bounded server authorization, exact ID verification, stale checks and physical device testing. No wager was placed.

## 7. Security, costs and limits

Only individual end-user display and internal research are covered here. PropLine terms sections 1, 2 and 2a prohibit bulk redistribution. Caesars, bet365 and Circa remain excluded. The operator script emits aggregate counts, no provider bodies. The secret travels only to a fixed HTTPS host in a header with redirects disabled. The public routes have an origin check, method, destination and typed ID validation, no query strings, no-store responses and a 40/minute per-IP edge limit per location. The index contains fixture and player IDs, no odds. Public IDs remain enumerable. CORS does not authenticate requests or prevent distributed scraping. The service has no provider proxy or public refresh command. Do not expose archives or add exports.

Scheduled maximum is 576 daily calls. Each manual run now budgets four calls and the updated workflow checks dispatch count, blocks reruns and serializes operators. Four dispatches plus the cron give 592 calls per UTC day, leaving 408 under normal operation. Four diagnostic runs this audit used 16 calls including the failed query. Final response reported 976 remaining at sample time. Other scripts, old refs and external key users can still spend credits. A provider failure or quota pause never extends the life of cached prices. The Odds API budget is independent.

[Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [DO limits](https://developers.cloudflare.com/durable-objects/platform/limits/) and [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) were checked. Workers Free allows 100,000 requests/day, 10 ms CPU per invocation and 128 MB memory. The outer scheduled handler delegates to SQLite Durable Objects with a 30-second default active CPU allowance. The DO free limits include 100,000 requests and 13,000 GB-s daily, five million rows read and 100,000 rows written daily and 5 GB SQL storage per account. Free limits are account-wide. Peak stored game JSON was 687,308 NFL and 1,107,636 NBA characters. The combined sample was about 6.44 MB before SQLite overhead. Refresh uses at most 30 game rows per league, 1.85 million characters per normalized game and a separate expiry index. At the sample size, 24 games plus seven metadata writes per cycle give about 8,928 logical writes/day before index, replacement and cleanup costs. The public board reads only two metadata rows after the next successful publish. Player lookup reads matching game rows too. One oversized snapshot aborts that league's transaction. Peak CPU, physical SQL storage, account traffic, billing plan and room under shared limits require Cloudflare dashboard verification. No purchases or paid resources.

## 8–10. Verification and release gates

Production Chromium and iPhone 13 WebKit emulation loaded both leagues, searched for priced players, opened profiles, selected a matchup and stat, added a current selection and removed it without a wager. Chromium needed a local certificate override. WebKit used normal certificate verification. WebKit activated v36 with 20 cached shell assets including propline.js, loaded both game boards and exercised the manual calculator. Offline reload returned a WebKit internal error. The proposed v37 cache isolates lookups to the current shell and removes older PropEdge versions. Offline availability is unverified. Current odds require a network connection. No physical iPhone or native sportsbook was tested.

Local history audit checked 14,405 NFL and 35,385 NBA player games against 208 and 395 finals. Four audit tests, two injury tests and the publication conflict test passed. Thirteen Worker tests passed. A local workerd simulation using fixture data sent two upstream requests for two same-slot ticks. Wrangler dry run resolved the DO and rate limiter. Three concurrent local Playwright workers on two CPU cores hit WebKit timeouts. The branch and CI disable retries. Consult the PR checks for the final fresh full run. Synthetic test cases stay outside the app data. Verify live CPU, storage, quota, match conflicts, expiry and player samples again before promoting the Worker. See [operations](worker/README.md) for rollback.
