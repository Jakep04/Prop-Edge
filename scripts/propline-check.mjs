// Never print URLs, headers, provider bodies, player names, prices or exceptions.
import { readFileSync } from "node:fs";
import { collect, indexRoster } from "../worker/provider.mjs";
import { sports } from "../worker/catalog.mjs";
const key = process.env.PROPLINE_API_KEY;
if (!key) {
  console.error("Missing PropLine secret");
  process.exit(1);
}
const read = (name) => JSON.parse(readFileSync("data/" + name + ".json"));
for (const league of Object.keys(sports)) {
  try {
    const nba = league === "NBA";
    const roster = read(nba ? "nba/index" : "nfl/roster");
    const games = await collect(
      indexRoster(
        league,
        roster,
        nba ? roster.fixtures : read("nfl/context").fixtures,
      ),
      key,
      fetch,
      Date.now(),
      (meta) => console.log({ league, ...meta }),
    );
    const players = games.flatMap((g) => Object.values(g.players));
    const rows = players.flat();
    const distinct = (i) =>
      [...new Set(rows.map((q) => q[i]))].sort().join(",");
    console.log(
      JSON.stringify({
        league,
        games: games.length,
        players: players.length,
        quotes: rows.length,
        alts: rows.filter((q) => q[6]).length,
        markets: distinct(0),
        books: distinct(1),
        maxGameBytes: Math.max(
          0,
          ...games.map((g) => JSON.stringify(g).length),
        ),
      }),
    );
  } catch {
    console.error("No verified results for " + league);
    process.exitCode = 1;
    break;
  }
}
