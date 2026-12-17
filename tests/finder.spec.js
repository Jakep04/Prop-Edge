const { test, expect } = require("@playwright/test");
test.use({ serviceWorkers: "block" });
test("home finds teams and combined searches, roster filters stay explicit", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto("/");
  const search = page.locator("#homeSearch");
  await search.fill("QB buf");
  await expect(page.locator("#homeMatches .playerLink").first()).toContainText(
    "Josh Allen",
  );
  await search.fill("san francisco");
  await page.getByRole("button", { name: /49ers roster/ }).click();
  const tabs = page.locator("#roleTabs");
  const rows = page.locator("#nflResults .playerLink");
  await expect(tabs.locator("[aria-pressed=true]")).toHaveText("First team");
  await expect(rows.first()).toContainText("Brock Purdy");
  await tabs.getByText("Backups").click();
  await expect(rows.first()).toBeVisible();
  const depth = await page.evaluate(() =>
    [...results.children].map((row) =>
      directory.index.players
        .find((p) => listingId(p) === row.dataset.id)
        .depth.filter((d) => d[0] === "Offense")
        .map((d) => d[2]),
    ),
  );
  expect(depth.every((r) => r.length && Math.min(...r) > 1)).toBe(true);
  await page.locator("#playerSearch").fill("purdy");
  await expect(tabs.locator("[aria-pressed=true]")).toHaveText("Backups");
  await expect(rows).toHaveCount(0);
  await page.getByText("Show across roster").click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Brock Purdy");
  await expect(page.locator("#playerSearch")).toHaveValue("purdy");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});
test("bench requires a recorded appearance and a verified starting five", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.locator("#nbaLoad").click();
  await page.locator("#homeSearch").fill("lal doncic");
  await expect(page.locator("#homeMatches .playerLink").first()).toContainText(
    "Luka",
  );
  await page.locator("#homeSearch").fill("Lakers");
  await page.getByRole("button", { name: /Lakers roster/ }).click();
  const rows = page.locator("#nflResults .playerLink");
  await expect(rows).toHaveCount(5);
  await page.locator("#roleTabs").getByText("Bench").click();
  await expect(rows.first()).toBeVisible();
  const ids = await rows.evaluateAll((rows) =>
    rows.map((row) => row.dataset.id),
  );
  const team = require("../data/nba/index.json").players.filter(
    (p) => p.last_recorded_team === "Lakers",
  );
  const last = team
    .map((p) => p.last_date)
    .sort()
    .pop();
  const bench = team.filter(
    (p) =>
      !p.started &&
      p.last_date === last &&
      require("../data/nba/" + p.id + ".json")[0]?.[0] === last,
  );
  expect(ids.sort()).toEqual(bench.map((p) => p.id).sort());
  expect(
    await page.evaluate(() => {
      const incomplete = [
        {
          last_date: "2026-01-01",
          last_recorded_team: "X",
          playedLastListing: true,
        },
      ];
      lineupIndex(incomplete);
      return reserveRole(incomplete[0]);
    }),
  ).toBe(false);
});
test("search handles initials, punctuation and team aliases", async ({
  page,
}) => {
  await page.goto("/");
  const names = await page.evaluate(() => [
    playerFinder("aj brown")({ name: "A.J. Brown", last_recorded_team: "NE" }),
    playerFinder("ja'marr")({
      name: "Ja’Marr Chase",
      last_recorded_team: "CIN",
    }),
    playerFinder("doncic")({
      name: "Luka Dončić",
      last_recorded_team: "Lakers",
    }),
    playerFinder("quarterback")({
      name: "Josh Allen",
      position: "QB",
      last_recorded_team: "BUF",
    }),
  ]);
  expect(names.every(Boolean)).toBe(true);
});
test("builder narrows the player list by team and recorded role", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#nbaLoad").click();
  await page.evaluate(() => {
    const root = document.createElement("div");
    root.id = "fixtureList";
    root.append(
      matchupPlayers({
        league: "NBA",
        away: "Lakers",
        home: "Celtics",
        date: "2026-12-16",
      }),
    );
    document.body.prepend(root);
  });
  const panel = page.locator("#fixtureList");
  await panel.locator("summary").click();
  await panel.getByLabel("Matchup team").selectOption("Lakers");
  await panel.getByLabel("Matchup lineup").selectOption("first");
  const players = panel.locator(".matchPlayer");
  await expect(players).toHaveCount(5);
  for (const text of await players.allTextContents())
    expect(text).toMatch(/Lakers.*Starter/);
  await panel.getByLabel("Matchup lineup").selectOption("bench");
  await expect(players.first()).toContainText("Bench");
  await expect(panel.locator(".matchPlayerList")).not.toContainText("Starter");
});

test("exact names prefer a current listing but retain both teams", async ({
  page,
}) => {
  await page.goto("/");
  const ranking = await page.evaluate(() => {
    const rank = playerFinder("Devonta Smith");
    return [
      { name: "Devonta Smith", last_recorded_team: "CAR", confirmed: false },
      { name: "DeVonta Smith", last_recorded_team: "PHI", confirmed: true },
    ]
      .filter(rank)
      .sort((a, b) => rank(b) - rank(a))
      .map((p) => p.last_recorded_team);
  });
  expect(ranking).toEqual(["PHI", "CAR"]);
});
