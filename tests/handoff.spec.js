const { test, expect } = require("@playwright/test");
test.use({ serviceWorkers: "block" });
// Synthetic offers only. No request leaves the local test app.
for (const same of [false, true])
  test(
    "FanDuel handoff · " + (same ? "same game" : "multi-game"),
    async ({ page }) => {
      const { renderCard } = await import("../scripts/prop-pilot.mjs");
      const stamp = (ms) => new Date(Date.now() + ms).toISOString();
      const startsAt = stamp(3600000);
      const date = new Date(startsAt).toLocaleDateString("sv-SE", {
        timeZone: "America/New_York",
      });
      const fixture = (n, away, home) => ({
        id: String(n).repeat(32),
        date,
        startsAt,
        away,
        home,
        offers: [],
      });
      const games = [fixture(1, "CHI", "BUF")];
      if (!same) games.push(fixture(2, "SEA", "PHI"));
      const players = games.length === 1 ? ["BUF", "CHI"] : ["BUF", "SEA"];
      const roster = players.map((team, i) => ({
        name: "Fixture " + i,
        id: "fixture" + i,
        last_recorded_team: team,
        confirmed: true,
        week: 1,
      }));
      const add = (e, i) => {
        const marketId = "42." + i,
          selectionId = String(i + 10);
        e.offers.push({
          event: e.id,
          player: roster[i].id,
          playerName: roster[i].name,
          team: players[i],
          book: "FanDuel",
          bookId: "fanduel",
          market: "passing_yards",
          side: i ? "Under" : "Over",
          price: -110,
          line: 210 + i,
          alternate: !!i,
          updatedAt: stamp(-5000),
          expiresAt: stamp(300000),
          links: {
            selectionId,
            marketId,
            selection:
              "https://sportsbook.fanduel.com/addToBetslip?marketId=" +
              marketId +
              "&selectionId=" +
              selectionId,
          },
        });
      };
      add(games[0], 0);
      add(games.at(-1), 1);
      await page.setViewportSize({ width: 320, height: 660 });
      await page.route("**/data/nfl-lines.html", (r) =>
        r.fulfill({
          contentType: "text/html",
          body: games.map(renderCard).join(""),
        }),
      );
      await page.route("**/data/nfl/context.json", (r) =>
        r.fulfill({
          json: {
            fixtures: games.map((e) => [date, e.away, e.home]),
          },
        }),
      );
      await page.route("**/data/nfl/roster.json", (r) =>
        r.fulfill({ json: { week: 1, players: roster } }),
      );
      await page.goto("/");
      await page.evaluate(() => {
        Object.defineProperty(navigator, "clipboard", {
          value: { writeText: async (text) => (window.copied = text) },
        });
        Object.defineProperty(navigator, "share", {
          value: async (data) => (window.shared = data.url),
        });
      });
      await page.locator(".slip").click();
      const lab = page.locator("#builderLab");
      for (let i = 0; i < 2; i++) {
        const group = lab
          .locator(".bookRows > details")
          .filter({ hasText: "Fixture " + i });
        await group.locator("summary").first().click();
        if (i) await group.getByText("Alternate lines").click();
        await group.locator(".bookToggle").click();
      }
      await page.locator("#reviewPicks").click();
      await page.locator("#makeParlay").click();
      const expected =
        "https://sportsbook.fanduel.com/addToBetslip?marketId%5B0%5D=42.0&selectionId%5B0%5D=10&marketId%5B1%5D=42.1&selectionId%5B1%5D=11";
      await expect(page.locator("#openFD")).toHaveAttribute("href", expected);
      await page.locator("#copyFD").click();
      await page.locator("#shareFD").click();
      expect(await page.evaluate(() => [window.copied, window.shared])).toEqual(
        [expected, expected],
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(320);
      expect(
        await page.evaluate(() => localStorage.getItem("prop-edge.draft")),
      ).not.toContain("https:");
      expect(
        await page.evaluate(() => {
          const blocked = [
            legs.slice(0, 1),
            [legs[0], legs[0]],
            ...[
              { bookId: "other" },
              { market: "rushing_yards" },
              { line: 1 },
              { price: 190 },
              { event: "missing" },
              { side: "Over" },
              { expiresAt: new Date(0).toISOString() },
            ].map((change) => [legs[0], { ...legs[1], ...change }]),
          ].every((list) => !fanDuelParlay(list, liveBooks()));
          const q = liveBooks()[1],
            old = q.destination;
          q.destination = liveBooks()[0].destination;
          const duplicate = !currentHandoff();
          q.destination = null;
          const missing = !currentHandoff();
          q.destination = old;
          return blocked && duplicate && missing;
        }),
      ).toBe(true);
      await page.evaluate(() => {
        window.shared = null;
        liveBooks()[0].expiresAt = new Date(0).toISOString();
      });
      await page.locator("#shareFD").click();
      expect(await page.evaluate(() => window.shared)).toBeNull();
      await expect(page.locator("#openFD")).not.toHaveAttribute(
        "href",
        expected,
      );
      await page.evaluate(() => loadBooks(true));
      games[0].offers[0].price = 140;
      await page.locator("#makeParlay").click();
      await expect(page.locator("#legs")).toContainText("Price changed");
      await expect(page.locator("#fdActions")).toBeHidden();
    },
  );
