const { test, expect } = require("@playwright/test");
test.use({ serviceWorkers: "block" });
test("day requests deduplicate games, respect dates and preserve free credits", async () => {
  const { fetchDay, reserve } = await import("../scripts/prop-pilot.mjs");
  const now = Date.parse("2026-12-16T15:00:00Z"),
    floor = reserve(now);
  const fixtures = [
    ["2026-12-16", "Wizards", "Celtics"],
    ["2026-12-16", "Lakers", "Warriors"],
    ["2026-12-17", "Bulls", "Bucks"],
  ];
  const events = fixtures.map(([date, a, h], i) => ({
    id: String(i).repeat(32),
    sport_key: "basketball_nba",
    commence_time: date + "T21:00:00Z",
    away_team: "City " + a,
    home_team: "City " + h,
  }));
  for (const [extra, date, expected] of [
    [12, undefined, [6, 6]],
    [4, undefined, [2, 2]],
    [1, undefined, []],
    [NaN, undefined, []],
    [12, fixtures[2][0], [6]],
  ]) {
    const calls = [];
    await fetchDay({
      events: [...events, events[0]],
      fixtures,
      roster: { players: [] },
      league: "NBA",
      now,
      remaining: floor + extra,
      keys: ["a", "b", "c", "d", "e", "f"],
      date,
      get: async (path, params) => {
        calls.push([path, params.markets.split(",").length]);
        return {
          body: events.find((e) => path.includes(e.id)),
          remaining: floor + extra,
        };
      },
    });
    expect(calls.map((c) => c[1])).toEqual(expected);
    if (date) expect(calls[0][0]).toContain(events[2].id);
  }
});
for (const league of ["NFL", "NBA"])
  test(
    league +
      " every game opens both rosters and historical stats without lines",
    async ({ page }) => {
      const nba = league === "NBA",
        player = nba ? "Luka Doncic" : "Josh Allen";
      const date = (offset) =>
        new Date(Date.now() + offset * 86400000).toLocaleDateString("sv-SE", {
          timeZone: "America/New_York",
        });
      const games = (
        nba
          ? [
              ["Celtics", "Lakers"],
              ["Wizards", "Bulls"],
              ["Heat", "Bucks"],
              ["Jazz", "Nets"],
            ]
          : [
              ["CHI", "BUF"],
              ["ATL", "NYG"],
              ["PHI", "DAL"],
              ["SEA", "SF"],
            ]
      ).map(([a, h], i) => [date(i === 3 ? 1 : 0), a, h, null, null]);
      await page.route("**/data/*-lines.html", (r) => r.fulfill({ body: "" }));
      await page.route("**/data/" + league.toLowerCase() + "/board.json", (r) =>
        r.fulfill({ json: games }),
      );
      await page.setViewportSize({ width: 320, height: 670 });
      await page.goto("/");
      if (nba) await page.locator("#nbaLoad").click();
      await page.locator(".slip").click();
      await expect(page.locator(".slateGame")).toHaveCount(3);
      await expect(page.locator(".slateGame .guidedTeam")).toHaveCount(6);
      await expect(page.locator(".slateGame .guidedGameFooter")).toHaveCount(3);
      await page.locator(".slateGame").first().click();
      await expect(page.locator(".slateGame")).toHaveCount(0);
      await expect(page.locator(".matchPlayers")).not.toHaveAttribute("open", "");
      await page.locator(".matchPlayers summary").click();
      await expect(page.locator(".matchPlayers")).toHaveAttribute("open", "");
      const input = page.locator(".matchPlayers input");
      await input.fill(player);
      await page
        .locator(".matchPlayerList button")
        .filter({ hasText: player })
        .first()
        .click();
      await expect(page.locator(".marketTitle")).toContainText("no book lines");
      await page.locator("#profileBack").click();
      await expect(input).toHaveValue(player);
      await expect(page.locator(".slateTeams button")).toHaveCount(2);
      await expect(page.locator(".slateGame")).toHaveCount(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(320);
      await page.getByRole("button", { name: /Back to games/ }).click();
      await expect(page.locator(".slateGame")).toHaveCount(3);
      await page.getByLabel("Schedule date (Eastern)").selectOption(date(1));
      await expect(page.locator(".slateGame")).toHaveCount(1);
      await expect(page.locator(".matchPlayers")).toHaveCount(0);
    },
  );

test("pregame updates spend only surplus on imminent games across UTC midnight", async () => {
  const { fetchDay, reserve } = await import("../scripts/prop-pilot.mjs");
  const now = Date.parse("2026-12-31T00:11:00Z");
  const events = [4, 40, 40, 90].map((mins, i) => ({
    id: String(i).repeat(32),
    sport_key: "basketball_nba",
    commence_time: new Date(now + mins * 60000).toISOString(),
    away_team: "City Away" + i,
    home_team: "City Home" + i,
  }));
  const fixtures = events.map((_, i) => ["2026-12-30", "Away" + i, "Home" + i]);
  const floor = reserve(now, "surplus");
  for (const extra of [NaN, 0, 1, 2, 100]) {
    const calls = [];
    await fetchDay({
      events,
      fixtures,
      now,
      automatic: true,
      pregame: true,
      remaining: floor + extra,
      league: "NBA",
      roster: { players: [] },
      keys: ["points", "alt", "reb", "alt_reb"],
      get: async (path, params) => {
        calls.push([path, params.markets]);
        return {
          remaining: 500,
          body: events.find((e) => path.includes(e.id)),
        };
      },
    });
    expect(calls).toHaveLength(extra >= 2 ? 1 : 0);
    if (calls.length) {
      expect(calls[0][1]).toBe("points,alt");
      expect(
        [events[1], events[2]].some((e) => calls[0][0].includes(e.id)),
      ).toBe(true);
    }
  }
});

 test("pregame refresh can publish ten minutes before start but not inside five", async () => {
  const { fetchDay, reserve } = await import("../scripts/prop-pilot.mjs");
  const now = Date.parse("2026-12-31T00:11:00Z");
  const events = [4, 10].map((mins, i) => ({id: String(i).repeat(32), sport_key: "basketball_nba", commence_time: new Date(now + mins * 60000).toISOString(), away_team: "City Away" + i, home_team: "City Home" + i}));
  const fixtures = events.map((_, i) => ["2026-12-30", "Away" + i, "Home" + i]);
  const calls = [];
  await fetchDay({events, fixtures, now, automatic: true, pregame: true, remaining: reserve(now, "surplus") + 100, league: "NBA", roster: {players: []}, keys: ["points", "alt"], get: async (path) => {calls.push(path); return {body: events[1], remaining: 500};}});
  expect(calls).toEqual(["/" + events[1].id + "/odds"]);
});
