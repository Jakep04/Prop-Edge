const { test, expect } = require("@playwright/test");
const now = Date.parse("2026-12-16T20:00:00Z");
test("regular refresh spreads four credits across four games on a 13-game slate", async () => {
  const { fetchDay, reserve } = await import("../scripts/prop-pilot.mjs");
  const fixtures = Array.from({ length: 13 }, (_, i) => [
    "2026-12-16",
    "Away" + i,
    "Home" + i,
  ]);
  const events = fixtures.map(([date, a, h], i) => ({
    id: i.toString(16).repeat(32),
    sport_key: "basketball_nba",
    commence_time: date + "T23:00:00Z",
    away_team: "City " + a,
    home_team: "City " + h,
  }));
  const remaining = reserve(now) + 4;
  const calls = [];
  await fetchDay({
    automatic: true,
    pregame: false,
    events,
    fixtures,
    roster: { players: [] },
    league: "NBA",
    now,
    remaining,
    keys: ["player_points", "player_points_alternate"],
    get: async (path, p) => {
      calls.push([path, p.markets]);
      return { body: events.find((e) => path.includes(e.id)), remaining };
    },
  });
  expect(new Set(calls.map((c) => c[0])).size).toBe(4);
  expect(calls.map((c) => c[1])).toEqual(Array(4).fill("player_points"));
});
for (const league of ["NFL", "NBA"])
  test(
    league + " free preflight matches fresh main and alternate props only",
    async () => {
      const { fillGaps } = await import("../scripts/odds-service.mjs");
      const { normalizeEvent } = await import("../scripts/prop-pilot.mjs");
      const nba = league === "NBA";
      const game = {
        id: "a".repeat(32),
        sport_key: nba ? "basketball_nba" : "americanfootball_nfl",
        away_team: nba ? "Los Angeles Lakers" : "Buffalo Bills",
        home_team: nba ? "Boston Celtics" : "Chicago Bears",
        commence_time: "2026-12-16T23:00:00Z",
      };
      const context = {
        now,
        league,
        fixtures: [
          ["2026-12-16", nba ? "Lakers" : "BUF", nba ? "Celtics" : "CHI"],
        ],
        roster: {
          season: 2026,
          asof: "2026-12-16",
          week: 1,
          players: [
            {
              name: "Test Player",
              id: "p",
              last_recorded_team: nba ? "Lakers" : "BUF",
              confirmed: true,
              week: 1,
              records: 1,
              last_date: "2026-12-15",
            },
          ],
        },
      };
      const line = {
        available: true,
        odds: "-110",
        overUnder: "10.5",
        lastUpdatedAt: new Date(now).toISOString(),
      };
      const event = {
        leagueID: league,
        type: "match",
        eventID: "fixture",
        status: {
          started: false,
          oddsAvailable: true,
          startsAt: game.commence_time,
        },
        teams: {
          away: { teamID: "a", names: { long: game.away_team } },
          home: { teamID: "b", names: { long: game.home_team } },
        },
        players: { p: { playerID: "p", teamID: "a", name: "Test Player" } },
        odds: {
          o: {
            playerID: "p",
            statEntityID: "p",
            statID: nba ? "points" : "passing_yards",
            periodID: "game",
            betTypeID: "ou",
            sideID: "over",
            byBookmaker: {
              fanduel: { ...line, altLines: [{ ...line, overUnder: "11.5" }] },
            },
          },
        },
      };
      let tier = "amateur",
        calls = 0;
      const request = async (url) => {
        calls++;
        return {
          ok: true,
          json: async () => ({
            success: true,
            data: url.endsWith("usage")
              ? {
                  tier,
                  isActive: true,
                  rateLimits: {
                    "per-month": {
                      "max-entities": 2500,
                      "current-entities": 0,
                    },
                  },
                }
              : [event],
          }),
        };
      };
      const run = (primary = []) =>
        fillGaps(primary, [game], context, normalizeEvent, {
          key: "test",
          request,
        });
      expect(await run([game])).toEqual([game]);
      expect(calls).toBe(0);
      tier = "paid";
      expect(await run()).toEqual([]);
      expect(calls).toBe(1);
      tier = "amateur";
      const [card] = await run();
      expect(card.offers.map((q) => [q.line, q.alternate, q.links])).toEqual([
        [10.5, false, null],
        [11.5, true, null],
      ]);
      event.players.p.teamID = "b";
      expect(await run()).toEqual([]);
      event.players.p.teamID = "a";
      event.status.started = true;
      expect(await run()).toEqual([]);
      event.status.started = false;
      const book = event.odds.o.byBookmaker.fanduel;
      book.altLines = [];
      book.lastUpdatedAt = new Date(now - 900000).toISOString();
      expect(await run()).toEqual([]);
    },
  );
