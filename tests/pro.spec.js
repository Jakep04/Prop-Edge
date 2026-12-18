const { test, expect } = require("@playwright/test");
test.use({ serviceWorkers: "block" });

async function player(page, name) {
  await page.goto("/");
  await page.fill("#homeSearch", name);
  await page.locator("#homeMatches .playerLink").first().click();
  await expect(page.locator("#profileHero h1")).toBeVisible();
}

test("resume exact player and retain preferred entry point and chart", async ({
  page,
}) => {
  await player(page, "Josh Allen");
  await page.click("#starPlayer");
  await page.click(".quick [data-page=home]");
  await expect(page.locator("#shortcuts button")).toHaveCount(1);
  await page.click("#menuToggle");
  await page.selectOption("#startRange", "L10");
  await page.selectOption("#startPage", "games");
  await page.reload();
  await expect(page.locator("#games")).toBeVisible();
  await page.click(".quick [data-page=home]");
  await page.click("#shortcuts button");
  await page.click("[data-market=passing_yards]");
  await expect(
    page.locator(".ranges [aria-pressed=true]").filter({ hasText: "L10" }),
  ).toBeVisible();
});
for (const [name, other, key] of [
  ["Josh Allen", "Patrick Mahomes", "passing_yards"],
  ["Luka Doncic", "Stephen Curry", "points"],
]) {
  test("compare game samples for " + name, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await player(page, name);
    await page.click("#comparePlayers");
    await page.fill("#pairSearch", other);
    await page.locator("#pairList button").first().click();
    await expect(page.locator("#pair thead")).toContainText(other);
    await page.selectOption("#pairRange", "10");
    const expected = await page.evaluate(
      (k) =>
        researchSample(
          selectedProfile.nflData.games
            .filter((g) => g.season_type === "REG")
            .slice(0, 10),
          k,
        ),
      key,
    );
    await expect(
      page.locator("#pair tbody tr").nth(1).locator("td").first(),
    ).toHaveText(expected);
    await page.selectOption("#pairVenue", "away");
    await expect(page.locator("#pair tbody")).toContainText("Latest game");
    expect(
      await page
        .locator("#pair")
        .evaluate((d) => d.scrollWidth <= d.clientWidth),
    ).toBe(true);
    await page.locator("#pair form button").click();
    await expect(page.locator("#comparePlayers")).toBeFocused();
  });
}

test("prospective scores distinguish pending, missing and paired outcomes", async ({
  page,
}) => {
  await page.route("**/data/performance.json*", (r) =>
    r.fulfill({
      json: {
        day: "2026-12-17",
        summary: {
          points: {
            n: 2,
            error: 3,
            benchmark: 5,
            players: 1,
            signed: -1,
            closer: 1,
            tied: 1,
            pending: 0,
            excluded: 1,
          },
          rebounds: { n: 0, pending: 3, excluded: 0 },
          assists: { n: 2, benchmark: 4, pending: 0, excluded: 0 },
        },
      },
    }),
  );
  await page.goto("/");
  await page.click(".quick [data-page=projections]");
  await page.click("#validation summary");
  const cards = page.locator(".resultCard");
  await expect(cards.first().locator("dd")).toHaveText([
    "1.50",
    "2.50",
    "-1.00",
  ]);
  await expect(cards.first()).toContainText("Bias -0.50");
  await expect(cards.nth(1)).toContainText("Awaiting results");
  await expect(cards.nth(2)).toContainText("Error metrics unavailable");
});
