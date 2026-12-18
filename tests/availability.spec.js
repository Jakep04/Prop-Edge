const { test, expect } = require("@playwright/test");
test.use({ serviceWorkers: "block" });
test("league switches refresh injury links, roster controls and Compare Lines", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto("/");
  await page.locator("[data-page=research]").click();
  for (const league of ["NFL", "NBA", "NFL"]) {
    await page.locator("#" + league.toLowerCase() + "Load").click();
    const nba = league === "NBA";
    await expect(page.locator("#lineLab summary").first()).toHaveText(
      "Compare lines · " + league,
    );
    const panel = page.locator("#teamReports");
    await expect(panel.locator(".reportLinks a").first()).toHaveAttribute(
      "href",
      nba
        ? "https://www.nba.com/players/injury-report"
        : "https://www.nfl.com/injuries/",
    );
    await page.selectOption("#historyTeam", nba ? "Lakers" : "SF");
    await expect(page.locator("#unitTabs button")).toHaveCount(4);
    if (nba) {
      await page.locator("#unitTabs").getByText("Guards").click();
      await expect(page.locator("#nflResults button").first()).toBeVisible();
      await expect(panel).not.toContainText("nflverse");
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
  }
});
test("a new out report removes only that game's offers and preserves the slip", async ({
  page,
}) => {
  const date = new Date().toLocaleDateString("sv-SE", {
    timeZone: "America/New_York",
  });
  const report = {
    id: "00-1234567",
    team: "SF",
    name: "Test Player",
    away: "SF",
    home: "LAC",
    date,
    status: "Questionable",
  };
  const data = {
    league: "NFL",
    week: 15,
    published: new Date().toISOString(),
    reports: [report],
  };
  await page.route("**/data/nfl/injuries.json", (r) =>
    r.fulfill({ json: data }),
  );
  await page.goto("/");
  await page.locator(".slip").click();
  await page.evaluate(async (r) => {
    await Promise.all([checkReports(true), loadBooks()]);
    const q = {
      player: r.id,
      league: "NFL",
      team: r.team,
      event: "test",
      bookId: "fanduel",
      book: "FanDuel",
      market: "passing_yards",
      side: "Over",
      line: 225,
      price: -110,
      playerName: r.name,
      updatedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 600000).toISOString(),
    };
    bookEvent = {
      id: "test",
      league: "NFL",
      date: r.date,
      away: r.away,
      home: r.home,
      startsAt: new Date(Date.now() + 3600000).toISOString(),
      offers: [q],
    };
    legs = [bookedLeg(q)];
    renderLegs();
  }, report);
  await expect(page.locator("#legs")).toContainText("Questionable");
  report.status = "Out";
  await page.evaluate(() => checkReports(true));
  await expect(page.locator("#legs")).toContainText("Reported out");
  expect(
    await page.evaluate(() => [
      legs.length,
      liveBooks().length,
      currentHandoff(),
      !!designation("00-1234567", "SF", { ...bookEvent, home: "BUF" }),
    ]),
  ).toEqual([1, 0, null, false]);
  data.reports = [];
  await page.evaluate(() => checkReports(true));
  expect(await page.evaluate(() => liveBooks().length)).toBe(1);
  await expect(page.locator("#legs")).not.toContainText("Reported out");
});
test("stale, ambiguous, future and practice-only reports do not set a game status", async ({
  page,
}) => {
  await page.goto("/");
  expect(
    await page.evaluate(() => {
      const r = {
        id: "00-1234567",
        name: "Example",
        date: "2026-12-17",
        team: "SF",
        away: "SF",
        home: "LAC",
        status: "Out",
      };
      const sample = {
        league: "NFL",
        week: 15,
        reports: [r],
        published: new Date().toISOString(),
      };
      return [
        { reports: [r, r] },
        { published: new Date(Date.now() + 60000).toISOString() },
        { published: new Date(Date.now() - 36 * 3600000).toISOString() },
        { reports: [{ ...r, status: "Limited" }] },
      ].every((change) => parseReport({ ...sample, ...change }) === null);
    }),
  ).toBe(true);
});

test("long injury lists support keyboard scrolling", async ({ page }) => {
  const date = new Date().toLocaleDateString("sv-SE", {
    timeZone: "America/New_York",
  });
  const reports = Array.from({ length: 12 }, (_, i) => ({
    date,
    id: "00-" + (1000000 + i),
    name: "Test Player " + i,
    away: "SF",
    home: "LAC",
    team: "SF",
    status: "Questionable",
  }));
  await page.route("**/data/nfl/injuries.json", (route) =>
    route.fulfill({
      json: {
        league: "NFL",
        week: 15,
        published: new Date().toISOString(),
        reports,
      },
    }),
  );
  await page.goto("/");
  await page.click(".quick [data-page=games]");
  await page.evaluate(() => checkReports(true));
  await page.click("#gameReports summary");
  const rows = page.locator("#gameReports .reportRows");
  await expect(rows).toHaveAccessibleName("NFL injury designations");
  await rows.focus();
  await expect(rows).toBeFocused();
  expect(await rows.evaluate((el) => el.tabIndex)).toBe(0);
  await page.keyboard.press("PageDown");
  await expect
    .poll(() => rows.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
});
