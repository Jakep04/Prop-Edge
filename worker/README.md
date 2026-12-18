# PropLine operations

The GitHub Pages client stays on its original feed until `propLineHost` in `propline.js` is set to a verified HTTPS workers.dev origin. A blank value disables the additional feed. Neither provider key belongs in Pages.

## Data and terms

Reviewed on 2026-12-17 against the [official schema](https://prop-line.com/openapi.json), [docs](https://prop-line.com/docs), [pricing](https://prop-line.com/pricing) and [terms](https://prop-line.com/terms). Sections 1, 2 and 2a permit individual prices in public and paid products and private storage for research. Bulk redistribution, resale and mirroring are prohibited. Keep the normalized cache private. No dumps, downloads, public archives, general proxy or raw responses. Review terms before expanding use. No licensed Caesars, bet365 or Circa data. The allowlist excludes exchanges, DFS, sweepstakes and unknown operators. Book availability varies by jurisdiction.

The scheduled job requests numeric, milestone and binary player markets including supported periods via GET /v1/sports/{sport_key}/odds with X-API-Key, markets and max_age=600. League keys are football_nfl and basketball_nba. See catalog.mjs for every requested key and mapping. Prices are American integers. Rejects suspended, in-play, unsupported period, restricted and missing or withdrawn outcomes. Alternate thresholds use line_type. Market last_update must match last_seen_at. A unique active roster identity and Eastern fixture must agree. The browser merges on league, both teams and date with at most 15 minutes of start-time difference and uses the earlier cutoff. It preserves exact existing selection links. PropLine picks have no assumed deep links. A changed event identifier can require reselecting a leg.

The league route returns fixture and player identifiers only. A player route returns a filtered price view for a selected identifier. This is an end-user display service. CORS is not authentication. The edge limits requests by IP per location. Visitors never trigger provider requests. The singleton SQLite Durable Object reserves two requests per five-minute UTC slot before awaiting I/O, at most 576 per day of the free 1,000. A 401, 403, 429, unexpected quota or 100 remaining stops polling until the next UTC day. Manual probes are separate and cost up to four calls each, with four daily dispatches allowed by the updated workflow. The Odds API quota is unchanged. A five-minute-old snapshot is delayed and expires at ten minutes or kickoff, whichever comes first. Provider outages do not renew expired quotes. Oversized or malformed responses fail closed. Per-event memory and CPU, scheduled delivery, SQLite limits and edge throttling need observation on the real account. See [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) and [Durable Objects Free](https://developers.cloudflare.com/durable-objects/platform/pricing/).

## Verify, deploy and roll back

1. Confirm the account has Workers Free, the existing propedge-api-sky-f722 service and encrypted Propline-api binding. Use Wrangler device login with account:read and workers_scripts:write. Keep credentials outside the repository. Confirm the workers.dev route is enabled. Inspect current code, bindings, migrations, triggers and deployment version. Record prior settings privately. Stop on an unrelated service or a conflicting route. No DNS permission is needed.
2. Run the commands below from the root with Wrangler 4.176.0. The manual Verify PropLine coverage action uses the separate GitHub secret and prints only aggregate checks. Never upload raw payloads or traces from authenticated sessions.
3. Deploy only after reconciling existing settings. Use `wrangler deploy --config worker/wrangler.jsonc`. Check /health, then /v1/NFL and /v1/NBA with the actual Pages Origin after a scheduled tick. Use only an identifier returned by the relevant index to verify one player, checking timestamps, fields and absence of credentials. Test wrong origins and unsupported requests. Inspect the next refresh and quota usage. Confirm no paid resources were enabled.
4. Set the verified public origin in propline.js, increment the client and service worker versions together, test and request review. Never merge as part of Worker rollout.
5. For rollback, disable the additional client origin and restore prior Pages assets through review. Remove only this job's cron and restore the recorded Worker version and triggers. Wrangler rollback cannot undo a Durable Object migration. If incompatible, redeploy the previous source while retaining the SQLite namespace and migration history. Preserve secrets. Verify existing odds, saved slips and scheduled jobs. Log out of Wrangler.

```sh
node --test worker/service.test.mjs
npx playwright test
wrangler deploy --config worker/wrangler.jsonc --dry-run
```

## Deployed service

The existing Worker is [propedge-api-sky-f722](https://propedge-api-sky-f722.db59th5d46.workers.dev/health). The original deployment was the Cloudflare Hello World starter without scheduled triggers. The Worker binding is named `Propline-api` and the separate GitHub Actions credential is `PROPLINE_API_KEY`. Both stay encrypted. No Cloudflare deployment token is required in GitHub. Use Wrangler device authorization with the owning Cloudflare login.

A new empty SQLite namespace arms one initialization alarm. It uses the same slot reservation as the cron and cannot run again after a reservation. The Worker reads roster and schedule files from Pages with a fallback to the same public repository on main. Redirects are rejected without forwarding credentials. The latest refresh status is returned without upstream error text. A delayed or failed refresh cannot extend the life of a price. The Worker serves only filtered player selections. Never treat a successful health response as proof of odds coverage.

The branch references the production host only on the Pages origin. Local development and CI use isolated test data. Recheck the production Pages origin after merge. A client running on another origin needs an explicit change to both origin checks.
