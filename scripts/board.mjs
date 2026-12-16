import { bookmakers, selectedBooks } from "./books-catalog.mjs";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const now = new Date();
const day = now.toLocaleDateString("sv-SE", { timeZone: "America/New_York" });
const name = (s) => typeof s === "string" && s.length > 0 && s.length <= 90;
const escapeText = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
export function scores(payload) {
  if (!Array.isArray(payload.data)) throw Error();
  return payload.data.flatMap((g) => {
    const home = g.home_team?.full_name,
      away = g.visitor_team?.full_name;
    if (
      !name(home) ||
      !name(away) ||
      !["final", "in_progress"].includes(g.status_state)
    )
      return [];
    const pair = [g.visitor_team_score, g.home_team_score];
    if (!pair.every((x) => Number.isInteger(x) && x >= 0)) return [];
    return [
      away +
        " " +
        pair[0] +
        " at " +
        home +
        " " +
        pair[1] +
        " · " +
        (g.status_state === "final" ? "Final" : "In progress at retrieval"),
    ];
  });
}
export function comparisons(events, time) {
  if (!Array.isArray(events)) throw Error();
  return events.flatMap((e) => {
    const start = Date.parse(e.commence_time);
    if (!Number.isFinite(start) || start <= time || start > time + 7 * 86400000)
      return [];
    const teams = [e.away_team, e.home_team];
    if (!teams.every(name) || teams[0] === teams[1]) return [];
    const books = [];
    for (const b of e.bookmakers || []) {
      const m = b.markets?.find((x) => x.key === "h2h");
      const stamp = Date.parse(m?.last_update || b.last_update);
      if (
        !m ||
        !name(b.title) ||
        !Number.isFinite(stamp) ||
        stamp > time + 60000 ||
        stamp < time - 3600000
      )
        continue;
      const pair = teams.map(
        (t) => m.outcomes.find((o) => o.name === t)?.price,
      );
      if (pair.every((x) => Number.isInteger(x) && Math.abs(x) >= 100))
        books.push({ pair, title: b.title });
    }
    if (books.length < 2) return [];
    const best = teams.map((t, i) => {
      const b = books.reduce((a, b) => (a.pair[i] >= b.pair[i] ? a : b));
      return (
        t + " " + (b.pair[i] > 0 ? "+" : "") + b.pair[i] + " (" + b.title + ")"
      );
    });
    return [
      new Date(start).toISOString().slice(0, 16).replace("T", " ") +
        " UTC · " +
        best.join(" / ") +
        " · " +
        books.length +
        " books",
    ];
  });
}
async function refresh(kind, key) {
  if (!key) {
    console.log(kind + " skipped. Secret unavailable.");
    return;
  }
  for (const sport of ["NFL", "NBA"]) {
    const nba = sport === "NBA",
      odds = kind === "odds";
    const url = odds
      ? "https://api.the-odds-api.com/v4/sports/" +
        (nba ? "basketball_nba" : "americanfootball_nfl") +
        "/odds/?bookmakers=" +
        bookmakers +
        "&markets=h2h&oddsFormat=american&apiKey=" +
        encodeURIComponent(key)
      : "https://api.balldontlie.io/" +
        (nba ? "" : "nfl/") +
        "v1/games?per_page=100&dates[]=" +
        day;
    try {
      const r = await fetch(url, {
        redirect: "error",
        signal: AbortSignal.timeout(20000),
        headers: odds ? {} : { Authorization: key },
      });
      if (!r.ok) throw Error();
      const data = await r.json();
      const rows = odds
        ? comparisons(data.map(selectedBooks), now.getTime())
        : scores(data);
      const html =
        "<section><time>" +
        now.toISOString() +
        "</time>" +
        rows.map((s) => "<p>" + escapeText(s) + "</p>").join("") +
        "</section>";
      if (
        [process.env.BALLDONTLIE_API_KEY, process.env.ODDS_API_KEY].some(
          (v) =>
            v && (html.includes(v) || html.includes(encodeURIComponent(v))),
        )
      )
        throw Error();
      writeFileSync("data/" + sport.toLowerCase() + "-" + kind + ".html", html);
      console.log(sport + " " + kind + " updated.");
    } catch {
      console.error(
        sport + " " + kind + " unavailable. Check account and quota.",
      );
      process.exitCode = 1;
    }
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await refresh("score", process.env.BALLDONTLIE_API_KEY);
  if (
    process.env.GITHUB_EVENT_NAME !== "schedule" ||
    [0, 16, 20].includes(now.getUTCHours())
  )
    await refresh("odds", process.env.ODDS_API_KEY);
}
