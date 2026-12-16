const { test, expect } = require("@playwright/test");
test.use({ serviceWorkers: "block" });
test("beta help preserves the active page and fits narrow phones", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 670 });
  await page.goto("/");
  await page.locator("#menuToggle").click();
  await page.locator("#drawer .betaJump").click();
  const info = page.locator("#betaInfo");
  await expect(info.locator("summary")).toBeFocused();
  await expect(page.locator("#home.active")).toBeVisible();
  await expect(info).toContainText("21+");
  await expect(info).toContainText("GitHub Pages");
  await expect(
    info.getByRole("link", { name: /National Council/ }),
  ).toHaveAttribute("href", /^https:\/\/www\.ncpgambling\.org\//);
  await info.locator("summary").click();
  await page.locator(".slip").click();
  await page.locator("#parlay .betaJump").click();
  await expect(info.locator("summary")).toBeFocused();
  await expect(page.locator("#parlay.active")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});
