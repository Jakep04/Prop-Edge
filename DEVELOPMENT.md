# PROP EDGE development
- [x] Inspect history, nightly publication, browser suite and current profiles
- [x] Cross-check Week 14 against official gamebook
- [x] NFL multi-season records, defensive context, red zone and validation
- [ ] NBA historical research and source verification
- [ ] Both sports on desktop and mobile, Pages verification

## NFL milestone
12/12 Playwright project cases passed in Chromium and iPhone 13 WebKit emulation. Independently read the [official BUF–GB gamebook](https://static.clubs.nfl.com/image/upload/packers/hnib49vz2vwmbfdwir4l) and matched all 14 named test fields for Allen, Cook and Jacobs. Limited spot check. Current snapshot includes 208 regular games, 32 defenses, 272 scheduled games and 2,019 prior-season IDs. Only players in the newer index are searchable. Weekly records can omit appearances with no stats.

[nflverse-data](https://github.com/nflverse/nflverse-data) lists [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Derived histories, ranks and counts use stats_player, stats_team and pbp releases, joined to [nfldata](https://github.com/nflverse/nfldata) dates. Schedule and PFR-origin snap upstream rights require separate review. No blanket license assurance. No new live or odds access. Existing ESPN mode requires independent authorization.

Red zone includes recorded run/pass roles from 1–20 yards, excluding two-point tries. Suppress unmatched totals, missing distances and zero-opportunity samples. No imputation. Historical windows are recorded regular games. Prior year adds 12 core metrics. Defensive averages use gross passing and rushing totals allowed per team game, ranks tied on equal means.

Walk-forward comparison for Josh Allen passing yards through 2026 W14 used 24 predictions, MAE 57.76 yards versus 74.63 for previous value. Five-game mean 210.80. Model screening on the same sample is exploratory. No independent future holdout, injury adjustment or betting accuracy claim.
