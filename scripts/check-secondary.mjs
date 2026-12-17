// Private capability check only. Never persist provider data or print account fields.
import { pathToFileURL } from "node:url";
const base = "https://api.sportsgameodds.com/v2/";
export async function freeClient(league, key, request = fetch) {
  if (!["NFL", "NBA"].includes(league) || !key)
    throw Error("Missing configuration");
  async function get(path) {
    const r = await request(base + path, {
      headers: { "x-api-key": key },
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    if (!r.ok) throw Error();
    const body = await r.json();
    if (body.success !== true) throw Error();
    return body;
  }
  const { data } = await get("account/usage");
  const limit = data.rateLimits?.["per-month"];
  const max = limit?.["max-entities"],
    used = limit?.["current-entities"];
  if (
    data.isActive !== true ||
    data.tier !== "amateur" ||
    !Number.isInteger(max) ||
    !Number.isInteger(used) ||
    used < 0 ||
    max - used < 2
  )
    throw Error();
  return { get, remaining: max - used };
}
export async function probe(league, key, request = fetch) {
  const { get } = await freeClient(league, key, request);
  const payload = await get(
    "events/?leagueID=" +
      league +
      "&live=true&limit=1&expandResults=true&includeAltLines=true&bookmakerID=fanduel,draftkings",
  );
  if (!Array.isArray(payload.data) || payload.data.length > 1) throw Error();
  const event = payload.data[0];
  if (!event) return { league, liveGame: false, limited: !!payload.notice };
  if (
    event.leagueID !== league ||
    !event.status?.started ||
    event.status.ended ||
    event.status.cancelled
  )
    throw Error();
  const players = new Set(Object.keys(event.players || {}));
  const stats = Object.entries(event.results?.game || {}).filter(
    ([id, row]) =>
      players.has(id) && Object.values(row || {}).some(Number.isFinite),
  );
  const prices = Object.values(event.odds || {}).filter(
    (q) =>
      players.has(q.playerID || q.statEntityID) &&
      Object.entries(q.byBookmaker || {}).some(
        ([id, b]) =>
          ["fanduel", "draftkings"].includes(id) &&
          b.available === true &&
          Number.isFinite(Date.parse(b.lastUpdatedAt)) &&
          /^[+-]?\d+$/.test(b.odds),
      ),
  );
  return {
    league,
    liveGame: true,
    playersWithStats: stats.length,
    playersWithPoints: stats.filter(([, row]) => Number.isFinite(row.points))
      .length,
    pricedPropRows: prices.length,
    limited: !!payload.notice,
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    console.log(await probe(process.argv[2], process.env.SGO_API_KEY));
  } catch {
    console.error(
      "Secondary check unavailable. Verify the free account, quota and response.",
    );
    process.exitCode = 1;
  }
}
