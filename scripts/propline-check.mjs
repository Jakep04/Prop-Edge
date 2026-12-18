// Operator only. Print aggregate counts and validated market keys, never provider bodies.
import { readFileSync } from "node:fs";
import { indexRoster, normalize, events } from "../worker/provider.mjs";
import { sports, books, oddsURL } from "../worker/catalog.mjs";
const key = process.env.PROPLINE_API_KEY;
const read = (name) => JSON.parse(readFileSync("data/" + name + ".json"));
async function request(url) {
  if (!key) throw Error();
  const response = await fetch(url, {
    headers: { "X-API-Key": key },
    redirect: "manual",
    signal: AbortSignal.timeout(35000),
  });
  const left = Number(response.headers.get("X-Daily-Remaining"));
  console.log({ status: response.status, remaining: left });
  if (
    !response.ok ||
    response.headers.get("X-Daily-Limit") !== "1000" ||
    !Number.isInteger(left) ||
    left <= 100
  )
    throw Error();
  return response;
}
for (const [league, sport] of Object.entries(sports)) {
  try {
    const nba = league === "NBA";
    const roster = read(nba ? "nba/index" : "nfl/roster");
    const ctx = indexRoster(
      league,
      roster,
      nba ? roster.fixtures : read("nfl/context").fixtures,
    );
    ctx.audit = {};
    const coverage = await (
      await request(
        "https://api.prop-line.com/v1/coverage/markets?sport=" +
          sport +
          "&days=7&periods=true",
      )
    ).json();
    const keys = new Set(),
      periods = new Set();
    for (const b of coverage.bookmakers)
      for (const p of b.props) {
        if (!/^[a-z0-9_]{1,64}$/.test(p.market)) continue;
        keys.add(p.market);
        if (/^[qh][1-4]$/.test(p.period)) periods.add(p.period);
      }
    console.log(
      league,
      "coverage",
      [...keys].sort().join(","),
      [...periods].sort().join(","),
    );
    const url = oddsURL(league);
    const query = [...keys].filter(
      (k) => k.startsWith("player_") && !k.includes("fantasy"),
    );
    if (!query.length) continue;
    console.log("requested", url.searchParams.get("markets"));
    url.searchParams.set("period", "all");
    const res = await request(url);
    let maxBytes = 0,
      totalBytes = 0,
      alts = 0,
      milestones = 0,
      binary = 0;

    const gameIds = new Set();
    let gameCount = 0,
      players = 0,
      largest = 0;
    const counts = {},
      accepted = {},
      shapes = {},
      now = Date.now();
    const add = (obj, k) => (obj[k] = (obj[k] || 0) + 1);
    for await (const e of events(res.body)) {
      for (const b of e.bookmakers)
        for (const m of b.markets) {
          if (!keys.has(m.key)) continue;
          for (const o of m.outcomes) {
            const k = m.key.slice(7);
            add(counts, k);
            const shape = e.live
              ? "live"
              : !Object.hasOwn(books, b.key)
                ? "book"
                : m.period
                  ? "period"
                  : o.point != null
                    ? "numeric"
                    : /^[0-9]+\+/.test(o.name)
                      ? "milestone"
                      : ["Yes", "No"].includes(o.name)
                        ? "yesno"
                        : "list";
            add(shapes, shape);
            if (!["live", "book", "numeric", "period"].includes(shape))
              add(shapes, k + "_" + shape);
          }
        }
      const game = normalize(e, ctx, now);
      if (game) {
        const bytes = JSON.stringify(game).length;
        totalBytes += bytes;
        maxBytes = Math.max(maxBytes, bytes);
      }
      if (game) {
        const identifier = JSON.stringify([game.date, game.away, game.home]);
        if (gameIds.has(identifier)) throw Error();
        gameIds.add(identifier);
        gameCount++;
        for (const rows of Object.values(game.players)) {
          players++;
          largest = Math.max(largest, rows.length);
          for (const q of rows) {
            add(accepted, q[0]);
            if (q[6]) alts++;
            if (q[7] === "milestone") milestones++;
            if (q[7] === "binary") binary++;
          }
        }
      }
    }
    console.log(
      league,
      JSON.stringify({
        counts,
        shapes,
        accepted,
        maxBytes,
        totalBytes,
        alts,
        milestones,
        binary,
        gameCount,
        players,
        largest,
        audit: ctx.audit,
      }),
    );
  } catch {
    console.error("No verified results for " + league);
    process.exitCode = 1;
    break;
  }
}
