// Service for the rendered app only. No provider payloads or credentials are published.
import { freeClient } from "./check-secondary.mjs";
import { selectedBooks } from "./books-catalog.mjs";

const markets = {
  NBA: { points: "points", rebounds: "rebounds", assists: "assists" },
  NFL: {
    passing_yards: "pass_yds",
    rushing_yards: "rush_yds",
    receiving_yards: "reception_yds",
  },
};
const bookIDs = {
  fanduel: "fanduel",
  draftkings: "draftkings",
  thescorebet: "espnbet",
};

// Keep the existing event ID. Only accept an exact, unique match in the free event list.
export function secondaryCard(event, games, context, normalize) {
  const { league, now, fixtures, roster } = context;
  const s = event?.status;
  if (
    event?.leagueID !== league ||
    event.type !== "match" ||
    !event.eventID ||
    s?.started !== false ||
    s.live ||
    s.ended ||
    s.cancelled ||
    s.delayed ||
    s.completed ||
    s.oddsAvailable !== true ||
    !(Date.parse(s.startsAt) > now + 900000)
  )
    return;
  const { away, home } = event.teams || {};
  if (!away?.teamID || !home?.teamID || away.teamID === home.teamID) return;
  const matches = games.filter(
    (g) =>
      Date.parse(g.commence_time) === Date.parse(s.startsAt) &&
      g.away_team === away.names?.long &&
      g.home_team === home.names?.long,
  );
  if (matches.length !== 1) return;
  const game = matches[0],
    books = [];
  const expected = new Map();
  for (const q of Object.values(event.odds || {})) {
    const p = event.players?.[q.playerID];
    if (
      !Object.hasOwn(markets[league], q.statID) ||
      q.periodID !== "game" ||
      q.betTypeID !== "ou" ||
      q.started ||
      q.cancelled ||
      q.ended ||
      !["under", "over"].includes(q.sideID) ||
      !p?.name ||
      !q.playerID ||
      q.playerID !== q.statEntityID ||
      q.playerID !== p.playerID ||
      ![away.teamID, home.teamID].includes(p.teamID)
    )
      continue;
    const prior = expected.get(p.name);
    expected.set(
      p.name,
      prior === undefined || prior === p.playerID ? p.playerID : null,
    );
    for (const [id, book] of Object.entries(q.byBookmaker || {})) {
      if (!Object.hasOwn(bookIDs, id) || book?.available !== true) continue;
      for (const b of [
        book,
        ...(Array.isArray(book.altLines) ? book.altLines : []),
      ]) {
        if (
          b?.available !== true ||
          !/^[+-]?\d+$/.test(b.odds) ||
          !/^\d+(\.\d+)?$/.test(b.overUnder) ||
          typeof b.lastUpdatedAt !== "string" ||
          !Number.isSafeInteger(Number(b.odds))
        )
          continue;
        const key =
          "player_" +
          markets[league][q.statID] +
          (b === book ? "" : "_alternate");
        // Never construct a FanDuel destination from guessed or unrelated IDs.
        books.push({
          key: bookIDs[id],
          markets: [
            {
              key,
              last_update: b.lastUpdatedAt,
              outcomes: [
                {
                  description: p.name,
                  name: q.sideID === "over" ? "Over" : "Under",
                  point: Number(b.overUnder),
                  price: Number(b.odds),
                },
              ],
            },
          ],
        });
      }
    }
  }
  if (!books.length) return;
  const card = normalize(
    game,
    selectedBooks({ ...game, bookmakers: books }),
    fixtures,
    roster,
    now,
    league,
  );
  const distinct = new Map();
  for (const q of card.offers) {
    const p = event.players[expected.get(q.playerName)];
    if (!p || q.team !== (p.teamID === away.teamID ? card.away : card.home))
      continue;
    const key = JSON.stringify([
      q.player,
      q.bookId,
      q.market,
      q.side,
      q.alternate ? q.line : null,
    ]);
    distinct.set(key, distinct.has(key) ? null : q);
  }
  card.offers = [...distinct.values()].filter(Boolean);
  if (card.offers.length) return { ...card, source: "SportsGameOdds" };
}

export async function fillGaps(
  primary,
  games,
  context,
  normalize,
  { key, request = fetch, strict = false } = {},
) {
  if (!games.length || !key) return primary;
  const ids = new Set(primary.map((c) => c.id));
  const gaps = games.filter((g) => !ids.has(g.id));
  if (!gaps.length) return primary;
  try {
    const { league, now } = context;
    const { get, remaining } = await freeClient(league, key, request);
    const day = new Date(now);
    const days =
      new Date(
        Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 0),
      ).getUTCDate() -
      day.getUTCDate() +
      1;
    // Up to four regular batches per UTC day across both leagues. No rapid polling.
    const limit = Math.min(16, gaps.length, Math.floor(remaining / (4 * days)));
    if (limit < 1) return primary;
    const starts = gaps.map((g) => Date.parse(g.commence_time));
    const params = new URLSearchParams({
      leagueID: league,
      started: "false",
      cancelled: "false",
      oddsAvailable: "true",
      limit,
      startsAfter: new Date(Math.min(...starts) - 1000).toISOString(),
      startsBefore: new Date(Math.max(...starts) + 1000).toISOString(),
      bookmakerID: Object.keys(bookIDs).join(","),
      includeAltLines: "true",
      includeOpposingOdds: "true",
    });
    const { data } = await get("events/?" + params);
    if (!Array.isArray(data) || data.length > limit) return primary;
    const candidates = new Map();
    for (const event of data) {
      const card = secondaryCard(event, gaps, context, normalize);
      if (card) candidates.set(card.id, candidates.has(card.id) ? null : card);
    }
    return [...primary, ...[...candidates.values()].filter(Boolean)];
  } catch {
    if (strict) throw Error("Secondary check failed");
    console.log(
      "Secondary source unavailable. Keeping verified primary quotes.",
    );
    return primary;
  }
}
