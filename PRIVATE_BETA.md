# PropEdge 3.0 · seven-day private beta

**Release gate** — [v40 production checks](PRO_RESEARCH.md) cover the existing release. For the new tasks, wait for owner approval and verify the deployed commit, v41 shell, an existing install upgrade and current prices on both leagues. Pause if the live status is uncertain. A Pages URL is public even when participation is invite-only. No invitations have been sent.

## Participation and privacy

Recruit 10–15 adult volunteers age 21+ where lawful. Aim for at least four physical iPhones, four Android phones and two desktop browsers. Include beginners and experienced researchers. Ask for keyboard-only, screen-reader and large-text sessions. Test with no deposits, wagers, connected betting accounts or API keys. A volunteer can stop at any time.

The Pages deployment is public. Limit invitations and feedback to the group. This is not access control. If pre-release code must remain private, use a supervised local build and an authorized test data environment. Never loosen Worker CORS for a preview. Do not publish participant lists or feedback in this public repository.

**Invitation draft**

> Could you spend ten minutes trying PropEdge as a sports research app? Please find a player, review their recent performance and try saving a practice slip. You never need to bet. Tell us what confused you, the sport, device and approximate time. Please omit personal details, bet amounts, screenshots of accounts and credentials.

## Daily protocol

Use two real scheduled games where available. Record unavailable markets as coverage gaps, never as failed picks. Test both leagues each day. Give no navigation hints during the first attempt. Repeat the same tasks after fixes and retain the original results.

| Day | Volunteer task | Facilitator check |
|---|---|---|
| 1 · Discover | Start on Home. Search a surname in the other league, then a team. Open a player, read one stat and pin their team. Set your preferred opening page. | Record seconds to first chart, wrong matches, need for help and ability to return to a filtered roster. |
| 2 · Interpret | Compare L5 with L15, switch to Away and Advanced. Use Compare to choose another player. Explain the two samples, dates, missing values, workload and opponent defense. | Compare a logged game against the credited source. Check whether participants distinguish all-team defense from the player's results. |
| 3 · Availability | Open Games → Data freshness & coverage. Inspect an injury designation or the official league report. | Verify the date, team and event. A missing injury record means unknown. Confirm a game-specific Out blocks the relevant offer. Use the test suite for scenarios unavailable that day. |
| 4 · Compare | Compare two prices at the same threshold and a different line, then try a stat without a quote. | Check event, book, threshold, side, timestamp, pushes and alternate labels. Ask whether a previous price is necessarily the opener. |
| 5 · Build | Save a named practice slip, edit a leg, remove and undo it, reload, then revisit it after a price refresh. | Confirm no duplicate or substituted picks. Check changed, unavailable and mixed-book warnings. Stop before any wager. No assertion of native prefill. |
| 6 · Access | Install where supported. Use enlarged text, VoiceOver or TalkBack and keyboard navigation. Disconnect after installation, switch leagues, reconnect. | Record phone model, OS, focus order, clipped controls, cache version and reconnect behavior. Old prices must never become actionable offline. |
| 7 · Retest | Reopen the app, find your pinned team and resume a player unaided. Compare historical tests with frozen results in Lab. Name one misleading or difficult step. | Measure return use, time to first chart and correct interpretation. Review unresolved issues and decide whether to extend the beta. |

## Evidence and stop rules

Record in a private local file. Use random codes and delete notes after the review period. Do not collect names, birthdays, contact details, credentials or sportsbook account screens.

~~~csv
code,day,utc,build,device,browser,league,task,seconds,assisted,pass_fail_blocked,coverage_gap,issue,severity,retest
~~~

- **Stop immediately** for a wrong player, event, side or threshold, hidden stale quote, misleading probability, unapproved data exposure or duplicate or omitted slip leg. Pause invitations, preserve redacted reproduction steps and notify the owner. Revert the affected release through a reviewed PR if deployed. Retest the specific failure plus the full suite.
- **Block expansion** for inaccessible core tasks, broken Back navigation, lost saved slips or a feed outage without visible status. Treat unavailable data honestly and track it separately from usability.
- **Proposed gates, not measured outcomes** — at least ten completed sessions, eight of the first ten testers reaching a chart unaided in 60 seconds, eight correctly distinguishing historical performance from a forecast, both physical phone platforms tested, no unresolved blockers, and two consecutive daily checks without quota violations. Report counts and denominators, including blocked sessions. Passing does not establish statistical accuracy or legal clearance.
- Check the release SHA, Pages deployment, Worker response age, provider daily allowance and remaining credits, ingestion workflows and Cloudflare usage daily. Pause before any billable threshold. Escalate a missing usage dashboard rather than assuming capacity.

## Session worksheet

Copy one row per task into private facilitator notes. Keep names, precise locations, account identifiers, bet amounts and screenshots with private content out of the repository.

| Volunteer code | Day and build | Device, browser, text size, assistive tech | League and task | Seconds | Unaided / assisted / blocked | Correct interpretation | First obstruction and severity | Retest outcome |
|---|---|---|---|---|---|---|---|---|

Counterbalance the starting league and test both installed and browser modes. Include a returning v40 install. For Compare, ask which games count after changing venue and why the two dates might differ. For Lab, ask which number is an error rather than a chance of winning. Record the answer before offering hints. Separate unavailable data from interaction failures. Stop the session on an incorrect player, substituted line, exposed credential or actionable expired selection. Report the build, anonymized reproduction steps and expected behavior.
