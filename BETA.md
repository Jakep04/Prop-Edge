# PROP EDGE · Private beta

**Decision on December 16, 2026 — invite a small adult group and hold paid promotion.** Spending authorized for this phase is $0. The main risk is opening a game with no fresh offers. At 6:31 pm Eastern the public NBA snapshot had timestamp-valid quotes for 43 players in 3 of 13 listed games. No NFL game was listed for the day. This is one observation. Some games may have started and the browser performs additional identity checks.

## A seven-day trial

1. Invite 10–25 adults aged 21+ individually where permitted. Include Safari on iPhone and desktop users. Ask for feedback privately. No account, wager or purchase is needed.
2. Have testers find a player, select a prop, check a push and a short history, switch windows, then find a different game. Have them try an unpriced matchup and locate player history.
3. In a supported location, use an empty installed FanDuel slip. Try two same-game legs, then a separate three-leg multi-game slip, including an alternate. Try NFL and NBA when each is available. Compare event, player, market, side, threshold and leg count one by one. Check both copy and open. Stop before wagering. Recheck a stale or changed offer and confirm no substitution.
4. Log date, sport, device/browser, task, pass or fail, and what went wrong. Use anonymous tester codes. Never collect account details, balances, keys or actual slip URLs. Ask before saving cropped screenshots and delete after triage. Invite return visits after 48 hours.
5. Review aggregate public coverage in the scheduled [Actions summaries](https://github.com/PropEdgeCo/Prop-Edge/actions/workflows/snapshots.yml). Each sample reads the published site before refresh. Zero is distinct from unavailable. Check several samples around start times. Report no-game days separately. The app does not track visitors.

### Invitation draft

> I’m testing PROP EDGE, a free NFL and NBA research site for adults 21+. Could you try finding a player, checking their recent games and building a sample slip? No bet needed. Some games don’t have current lines. Tell me where you got stuck and what device you used. Please leave account details out. https://propedgeco.github.io/Prop-Edge/

### Proposed launch checks

- At least 10 completed sessions. At least 8 of the first 10 testers find a player and read a chart unaided. Record whether they return.
- No known wrong-player matches, mislabeled stale quotes, incorrect grades, missing legs or substitutions. Stop promotion and investigate any such report.
- Jacob reports successful testing with friends. Record each device and scenario separately before promising a particular FanDuel behavior. The URL format is undocumented.
- Before advertising line availability, observe at least 80% of sampled game-day sessions with usable quotes for the tester’s intended game within 75 minutes of start, over seven days and at least one NFL slate. This is a proposed product target. The full-day Actions counts alone cannot establish it.
- Review [source rights](SOURCES.md), applicable age and location rules, gambling-related ad policies and privacy obligations before public promotion. Verify [GitHub Pages restrictions](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) before commercial use or a campaign directed at transactions. Keep Pages for the research beta. Obtain qualified review before monetizing.

## Optional budget in USD

| Stage | Proposed cap | Decision |
| --- | ---: | --- |
| Private beta | $0 | Collect seven days of feedback and quote availability first. |
| First data trial | $30 for one month | Only after separate approval, rights review and evidence that quota limits are the bottleneck. Verify renewal settings and provider terms first. |
| Advertising | $0 for now | Start with the invitation. Consider a separate $50 total experiment only after the launch checks and platform eligibility are confirmed. |

[The Odds API](https://the-odds-api.com/) listed 500 free credits and a $30/month 20,000-credit tier when checked December 16. One six-market request per game for the three selected books is budgeted at six credits. For illustration, 10 games per day × 6 markets × 8 refreshes × 30 days = 14,400 credits. Three daily team-price runs for two sports add up to 180. Actual usage depends on slates and returned markets. An upgrade alone cannot change scheduling, rights, Pages publication delays or sportsbook acceptance. No plan has been purchased or changed.

## Statistical checks

Run `python3 scripts/audit_profiles.py` and `node scripts/validate.js` from the repository root. The Dec 16 snapshot passed 205,253 NFL summary checks over 14,405 regular-season records and consistency checks covering 35,083 NBA rows. Historical walk-forward mean absolute errors follow. Lower values indicate smaller misses.

| Market | Forecasts | Last five mean | Previous game |
| --- | ---: | ---: | ---: |
| NFL passing yards | 266 | 58.408 | 73.195 |
| NFL rushing yards | 1,396 | 12.966 | 15.261 |
| NFL receiving yards | 2,061 | 19.618 | 24.600 |
| NBA points | 7,295 | 4.974 | 5.994 |
| NBA rebounds | 7,227 | 1.990 | 2.455 |
| NBA assists | 7,064 | 1.467 | 1.756 |

The replay scores eligible predictions only. The frozen forward tracker had zero settled predictions in this snapshot. No claim of betting profitability or future accuracy is justified.
