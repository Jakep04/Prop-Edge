// Manual branch-only experiment. Never imported by the site or used to submit a bet.
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import destination from "../book-links.js";
import { pilot } from "./prop-pilot.mjs";

function pair(q) {
  const d = destination(q.bookId, q.links);
  if (d?.kind !== "selection") return;
  const p = new URL(d.url).searchParams;
  return [p.get("marketId"), p.get("selectionId")];
}

// Hypothesis only: FanDuel accepts zero-based indexed pairs on its single-pick path.
export function candidate(legs, events, now = Date.now()) {
  if (legs.length < 2) return null;
  const seen = new Set(),
    markets = new Set();
  const url = new URL("https://sportsbook.fanduel.com/addToBetslip");
  for (const [i, leg] of legs.entries()) {
    const matching = events.filter((e) => e.id === leg.event);
    if (matching.length !== 1 || !(Date.parse(matching[0].startsAt) > now))
      return null;
    const fields = ["event", "player", "market", "side", "line", "bookId"];
    const rows = matching[0].offers.filter((q) =>
      fields.every((k) => q[k] === leg[k]),
    );
    if (rows.length !== 1) return null;
    const q = rows[0],
      ids = pair(q),
      key = JSON.stringify([q.event, q.player, q.market]);
    if (
      !ids ||
      !q.player ||
      !q.market ||
      !q.event ||
      !Number.isFinite(q.line) ||
      !["Over", "Under"].includes(q.side) ||
      !Number.isInteger(q.price) ||
      q.price !== leg.price ||
      !(
        Date.parse(q.updatedAt) <= now &&
        now < Date.parse(q.expiresAt) &&
        Date.parse(q.expiresAt) <= Date.parse(q.updatedAt) + 900000
      ) ||
      seen.has(key) ||
      markets.has(ids[0])
    )
      return null;
    const aliases = events
      .flatMap((e) => e.offers)
      .filter((o) => pair(o)?.join(":") === ids.join(":"));
    if (aliases.length !== 1) return null;
    seen.add(key);
    markets.add(ids[0]);
    url.searchParams.set("marketId[" + i + "]", ids[0]);
    url.searchParams.set("selectionId[" + i + "]", ids[1]);
  }
  return url.href;
}
async function run() {
  const events = [];
  for (const index of [0, 1]) {
    const e = await pilot(process.env.ODDS_API_KEY, fetch, true, index);
    if (!e) break;
    events.push(e);
  }
  const picks = (e) =>
    e.offers.filter((q) => q.market === "passing_yards" && pair(q));
  const lines = [
    "## Unverified FanDuel routing tests",
    "Check an empty slip on iPhone. Compare both legs. Do not place a wager.",
  ];
  for (const same of [false, true]) {
    const title = same ? "Same game" : "Multi-game";
    let found = false;
    outer: for (const a of events) {
      for (const b of events) {
        if ((a.id === b.id) !== same) continue;
        for (const x of picks(a).sort(
          (x, y) => Number(x.alternate) - Number(y.alternate),
        )) {
          for (const y of picks(b).sort(
            (x, y) => Number(y.alternate) - Number(x.alternate),
          )) {
            if (x.player === y.player) continue;
            const link = candidate([x, y], events);
            if (!link) continue;
            lines.push("", "### " + title + " · unverified");
            for (const [e, q] of [
              [a, x],
              [b, y],
            ]) {
              lines.push(
                "- " +
                  e.date +
                  " " +
                  e.away +
                  " at " +
                  e.home +
                  " · " +
                  q.playerName.replace(/[^a-zA-Z .'-]/g, "") +
                  " · " +
                  q.side +
                  " " +
                  q.line +
                  " passing yards" +
                  (q.alternate ? " (alternate)" : ""),
              );
            }
            lines.push(
              "",
              "Discard after " + [x.expiresAt, y.expiresAt].sort()[0],
              "",
              "[Test both selections](" + link + ")",
            );
            found = true;
            break outer;
          }
        }
      }
    }
    if (!found) lines.push("", title + " unavailable");
  }
  // Echo only the rendered verification cards for CLI reviewers without a web session.
  console.log(lines.join("\n"));
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n");
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  run().catch(() => {
    console.error(
      "Experiment unavailable. Check the Actions secret and provider status.",
    );
    process.exitCode = 1;
  });
}
