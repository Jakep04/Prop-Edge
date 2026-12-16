const { test, expect } = require("@playwright/test");
test("all directory rows have usable biographical details", async ({
  page,
}) => {
  await page.goto("/");
  for (const [league, file] of [
    ["NFL", "nfl/roster"],
    ["NBA", "nba/index"],
  ]) {
    const rows = require("../data/" + file + ".json").players;
    const missing = await page.evaluate(
      ([rows, league]) =>
        rows.filter((p) => !playerFacts(p, league).length).map((p) => p.name),
      [rows, league],
    );
    expect(missing).toEqual([]);
  }
});
test("featured photograph and listing-only profile stay separate", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Explore players" }).click();
  await page.locator("#playerSearch").fill("Patrick Mahomes");
  await page.locator("#nflResults button").first().click();
  await expect(page.locator("#profileHero img")).toHaveAttribute(
    "src",
    "assets/00-0033873.webp",
  );
  await expect(page.locator("#profileHero .photoDate")).toHaveText("Photo · 2023");
  await expect(page.locator("#bioPanel")).toContainText("Texas Tech");
  await page.locator("#profile button").first().click();
  await page.locator("#nbaLoad").click();
  const p = require("../data/nba/index.json").players.find((p) => !p.records);
  if (!p) return;
  await page.locator("#playerSearch").fill(p.name);
  await page.locator('#nflResults button[data-id="' + p.id + '"]').click();
  await expect(page.locator("#profileHero img")).toHaveCount(0);
  await expect(page.locator("#profileHero .photoDate")).toHaveCount(0);
  await expect(page.locator("#bioPanel dd").first()).toBeVisible();
  await expect(page.locator("#profileBody")).toContainText("No verified");
  await expect(page.locator("#profileTabs button")).toHaveCount(0);
});
