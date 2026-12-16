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
  await expect(page.locator("#profileHero .photoDate")).toHaveText(
    "Photo · 2023",
  );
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
test("compact research handles completed schedules and missing stats", async ({
  page,
}) => {
  await page.goto("/");
  const latest = await page.evaluate(() => {
    const target = document.createElement("div");
    const fixtures = [
      ["2020-01-01", "A", "B"],
      ["2020-01-02", "B", "A"],
    ];
    matchup({ lastTeam: "A", context: { fixtures, defense: {} } }, target);
    return [
      target.querySelector("select").selectedIndex,
      target.querySelector("td:nth-child(2)").textContent,
    ];
  });
  expect(latest).toEqual([1, "—"]);
  await page.getByRole("button", { name: "Explore players" }).click();
  await page.locator("#playerSearch").fill("Josh Allen");
  await page.locator("#nbaLoad").click();
  await expect(page.locator("#playerSearch")).toHaveValue("");
  await expect(page.locator("#nbaLoad")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.locator("#playerSearch").fill("Luka");
  await page.locator('#nflResults button[data-id="1629029"]').click();
  await expect(page.locator("#bioPanel dl")).toBeHidden();
  await expect(page.locator(".windows")).toBeVisible();
  await page.getByText("Player bio", { exact: true }).click();
  await expect(page.locator("#bioPanel dl")).toBeVisible();
});

test.describe("Intercepted box scores", () => {
  test.use({ serviceWorkers: "block" });
  test("a missing rebound invalidates NBA combination stats", async ({
    page,
  }) => {
    const rows = JSON.parse(
      JSON.stringify(require("../data/nba/1629029.json")),
    );
    const keys = require("../data/nba/index.json").keys;
    rows[0][4 + keys.indexOf("rebounds")] = null;
    await page.route("**/data/nba/1629029.json", (route) =>
      route.fulfill({ json: rows }),
    );
    await page.goto("/");
    await page.locator("#nbaLoad").click();
    await page.locator(".pulseCard").filter({ hasText: "Luka" }).click();
    await page
      .getByLabel("Player metric")
      .selectOption("points_rebounds_assists");
    await expect(page.locator("#profileBody")).toContainText(
      "Incomplete coverage",
    );
    await expect(page.locator(".windows article")).toHaveCount(0);
  });
});
