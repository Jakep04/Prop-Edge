// Manual, counts-only evaluation. Never write secondary data to the website.
import { readFileSync } from "node:fs";
import { matchup, normalizeEvent } from "./prop-pilot.mjs";
import { fillGaps } from "./odds-service.mjs";

async function check() {
  const {
    LEAGUE: league,
    SGO_API_KEY: key,
    ODDS_API_KEY: primary,
  } = process.env;
  if (!["NBA", "NFL"].includes(league) || !key || !primary) throw Error();
  const nba = league === "NBA";
  const sport = nba ? "basketball_nba" : "americanfootball_nfl";
  const url = new URL(
    "https://api.the-odds-api.com/v4/sports/" + sport + "/events",
  );
  url.searchParams.set("apiKey", primary);
  const res = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw Error();
  const events = await res.json();
  const read = (file) =>
    JSON.parse(readFileSync("data/" + file + ".json", "utf8"));
  const roster = read(nba ? "nba/index" : "nfl/roster");
  const fixtures = nba ? roster.fixtures : read("nfl/context").fixtures;
  const now = Date.now();
  const eligible = events
    .filter(
      (e) =>
        matchup(e, fixtures, now, league) &&
        Date.parse(e.commence_time) > now + 900000,
    )
    .sort((a, b) => Date.parse(a.commence_time) - Date.parse(b.commence_time));
  if (!eligible.length) return { scheduled: 0 };
  const date = matchup(eligible[0], fixtures, now, league)[0];
  const games = eligible.filter(
    (e) => matchup(e, fixtures, now, league)[0] === date,
  );
  const html = readFileSync(
    "data/" + league.toLowerCase() + "-lines.html",
    "utf8",
  );
  const covered = new Set();
  for (const section of html.split("<section ").slice(1)) {
    const id = section.match(/data-id="([a-f0-9]{32})"/)?.[1];
    if (
      [...section.matchAll(/data-expires="([^"]+)"/g)].some(
        (m) => Date.parse(m[1]) > now,
      )
    )
      covered.add(id);
  }
  const existing = games.filter((g) => covered.has(g.id));
  const cards = await fillGaps(
    existing,
    games,
    { league, fixtures, roster, now },
    normalizeEvent,
    { key, strict: true },
  );
  const added = cards.slice(existing.length);
  return {
    date,
    scheduled: games.length,
    existing: existing.length,
    additionalGames: added.length,
    additionalOffers: added.reduce((n, c) => n + c.offers.length, 0),
  };
}
check()
  .then(console.log)
  .catch(() => {
    console.error(
      "Pregame check unavailable. Check free credentials, quota and source status.",
    );
    process.exitCode = 1;
  });
