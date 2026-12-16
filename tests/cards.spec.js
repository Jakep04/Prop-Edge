const { test, expect } = require("@playwright/test");
test.use({ serviceWorkers: "block" });
test("scheduled snapshots display only fresh text", async ({ page }) => {
  await page.route("**/data/nfl-score.html", (r) =>
    r.fulfill({
      body:
        "<section><time>" +
        new Date(Date.now() - 10000).toISOString() +
        "</time><p>Test result</p></section>",
    }),
  );
  await page.route("**/data/nfl-odds.html", (r) =>
    r.fulfill({
      body: "<section><time>2020-01-01</time><p>Expired price</p></section>",
    }),
  );
  await page.goto("/");
  await page.locator('[data-page="games"]').click();
  await page.locator("#snapshots summary").click();
  await expect(page.locator("#scheduledCards")).toContainText("Test result");
  await expect(page.locator("#scheduledCards")).toContainText(
    "No recent automatic",
  );
  await expect(page.locator("#scheduledCards")).not.toContainText(
    "Expired price",
  );
});
