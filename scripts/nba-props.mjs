import { fetchDay, reserve, renderCard, stillFresh, mergeLineCards } from "./prop-pilot.mjs";
export { reserve };
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const markets = ["points","rebounds","assists","threes","steals","blocks","turnovers","points_rebounds_assists","points_rebounds","points_assists","rebounds_assists"].map(k=>"player_"+k).concat(["points","rebounds","assists","threes","points_rebounds_assists"].map(k=>"player_"+k+"_alternate"));
export async function nbaProps(
  key,
  index,
  request = fetch,
  now = Date.now(),
  fullDay = false,
) {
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
    return { body: await response.json(), remaining: balance };
  }
  const { body, remaining: balance } = await get("");
  if (
    !Number.isInteger(balance) ||
    balance < reserve(now) + (fullDay ? 1 : markets.length)
  ) {
    console.log("Insufficient or unknown free balance");
    return;
  }
  return fetchDay({
    events: body,
    limit: fullDay ? Infinity : 1,
    fixtures: index.fixtures,
    roster: index,
    league: "NBA",
    now,
    remaining: balance,
    keys: markets,
    get,
    date: process.env.SLATE_DATE,
  });
}
async function run() {
  const key = process.env.ODDS_API_KEY,
    day = new Date(),
    path = "data/nba-lines.html";
  if (process.env.GITHUB_EVENT_NAME === "schedule") {
    if (stillFresh(path, day.getTime())) return;
    const firstHour = process.env.PREGAME_ONLY === "true" ? 16 : 20;
    if (process.env.FIVE_REFRESH !== "true" && day.getUTCHours() < firstHour && day.getUTCHours() >= 4) return;
  }
  const event = await nbaProps(
    key,
    JSON.parse(readFileSync("data/nba/index.json")),
    fetch,
    Date.now(),
    process.argv.includes("--card"),
  );
  if (!event) return;
  const html = [event, ...(event.additional || [])]
    .map(renderCard)
    .join("\n")
    .replace(
      "<section ",
      '<section data-run="' + day.toISOString().slice(0, 10) + '" ',
    );
  if (html.includes(key) || html.includes(encodeURIComponent(key)))
    throw Error();
  if (process.argv.includes("--card")) writeFileSync(path, mergeLineCards(path, html));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  run().catch(() => {
    console.error("NBA lines unavailable");
    process.exitCode = 1;
  });
