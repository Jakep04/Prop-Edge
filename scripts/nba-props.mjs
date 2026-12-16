import {
  bookmakers,
  selectedBooks,
  dailyMoneylines,
} from "./books-catalog.mjs";
// One upcoming game per refresh. No provider JSON or key is published.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { matchup, normalizeEvent, renderCard } from "./prop-pilot.mjs";
const markets = ["points", "rebounds", "assists"].flatMap((k) => [
  "player_" + k,
  "player_" + k + "_alternate",
]);
export function reserve(now) {
  const day = new Date(now);
  let credits = 0;
  for (
    const month = day.getUTCMonth();
    day.getUTCMonth() === month;
    day.setUTCDate(day.getUTCDate() + 1)
  ) {
    credits += dailyMoneylines;
    if ([0, 4].includes(day.getUTCDay())) credits += 8;
  }
  return credits;
}
export async function nbaProps(key, index, request = fetch, now = Date.now()) {
  if (!key) throw Error();
  async function get(path, params = {}) {
    const url = new URL(
      "https://api.the-odds-api.com/v4/sports/basketball_nba/events" + path,
    );
    url.search = new URLSearchParams({ ...params, apiKey: key });
    const response = await request(url, {
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw Error();
    const balance = Number(response.headers.get("x-requests-remaining"));
    console.log("Remaining credits", balance);
    return { body: await response.json(), balance };
  }
  const { body, balance } = await get("");
  if (!Number.isInteger(balance) || balance < reserve(now) + markets.length) {
    console.log("Insufficient or unknown free balance");
    return;
  }
  const game = body
    .filter(
      (e) =>
        matchup(e, index.fixtures, now, "NBA") &&
        Date.parse(e.commence_time) > now + 900000,
    )
    .sort(
      (a, b) => Date.parse(a.commence_time) - Date.parse(b.commence_time),
    )[0];
  if (!game) {
    console.log("No upcoming NBA matchup");
    return;
  }
  const result = await get("/" + game.id + "/odds", {
    bookmakers,
    markets: markets.join(","),
    includeLinks: "true",
    includeSids: "true",
    oddsFormat: "american",
  });
  const event = normalizeEvent(
    game,
    selectedBooks(result.body),
    index.fixtures,
    index,
    now,
    "NBA",
  );
  console.log("Books", [...new Set(event.offers.map((q) => q.book))]);
  console.log(
    event.away,
    event.home,
    "NBA outcomes",
    event.offers.length,
    "alternates",
    event.offers.filter((q) => q.alternate).length,
    "selection links",
    event.offers.filter((q) => q.links?.selection).length,
  );
  return event;
}
async function run() {
  const key = process.env.ODDS_API_KEY,
    day = new Date(),
    path = "data/nba-lines.html";
  if (process.env.GITHUB_EVENT_NAME === "schedule") {
    if (
      day.getUTCHours() < 20 ||
      readFileSync(path, "utf8").includes(
        'data-run="' + day.toISOString().slice(0, 10) + '"',
      )
    )
      return;
  }
  const event = await nbaProps(
    key,
    JSON.parse(readFileSync("data/nba/index.json")),
  );
  if (!event) return;
  const html = renderCard(event).replace(
    "<section ",
    '<section data-run="' + day.toISOString().slice(0, 10) + '" ',
  );
  if (html.includes(key) || html.includes(encodeURIComponent(key)))
    throw Error();
  if (process.argv.includes("--card")) writeFileSync(path, html);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  run().catch(() => {
    console.error("NBA lines unavailable");
    process.exitCode = 1;
  });
