// Branch-only smoke check. The provider step has already finished and no key is needed.
const { webkit, devices } = require("@playwright/test");
const assert = require("node:assert/strict");
(async () => {
  const browser = await webkit.launch();
  try {
    const page = await browser.newPage({
      ...devices["iPhone 13"],
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(15000);
    await page.goto("http://127.0.0.1:8080/");
    const capture = async (name) => {
      await page.waitForTimeout(350);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      );
      await page.screenshot({ path: "review/" + name + ".png" });
    };
    await page.locator("#homeSearch").waitFor();
    await page.getByRole("button", { name: "Explore players" }).click();
    await page.locator("#lineLab>summary").click();
    const lab = page.locator("#lineLab");
    await lab.locator(".bookRows summary").first().waitFor();
    await lab
      .locator('[aria-label="Common props"]')
      .selectOption("passing_yards");
    await lab.locator(".bookRows summary").first().click();
    await lab.locator(".bookToggle").first().waitFor();
    await capture("sportsbooks");
    await lab.getByText("Chart & compare").first().click();
    const panel = page.locator(".marketDetail");
    await panel.locator("select").first().waitFor();
    const choices = await page.evaluate(() => {
      const d = selectedProfile.nflData;
      const offers = currentOffers(d).filter(
        (q) => q.market === "passing_yards",
      );
      const main = offers.find((q) => !q.alternate && q.side === "Over");
      const alt = offers
        .filter(
          (q) =>
            q.side === main.side &&
            q.alternate &&
            q.line !== main.line &&
            q.book !== main.book,
        )
        .sort(
          (a, b) => Math.abs(a.line - main.line) - Math.abs(b.line - main.line),
        );
      const other = alt.find(
        (q) => q.line !== alt[0].line && q.book !== alt[0].book,
      );
      return [main, alt[0], other].map((q) => String(offers.indexOf(q)));
    });
    assert(!choices.includes("-1"));
    for (const [i, value] of choices.entries())
      await panel.locator("select").nth(i).selectOption(value);
    await panel.locator(".gradeLine").nth(2).waitFor();
    await panel.locator(".ranges").getByText("L10", { exact: true }).click();
    await panel.locator("summary").first().click();
    await panel
      .locator(".ranges")
      .evaluate((el) =>
        window.scrollTo(
          0,
          window.scrollY + el.getBoundingClientRect().top - 122,
        ),
      );
    assert.equal(await panel.locator(".bars button").count(), 10);
    await capture("comparison");
    await panel.locator(".pickButtons button").first().click();
    await page.locator(".slip").click();
    await page.locator("#builderLab[open] > summary").click();
    await page.locator("#legs .remove").waitFor();
    assert(
      !/unavailable|Stale|changed/.test(
        await page.locator("#legs").innerText(),
      ),
    );
    await capture("review");
    console.log(
      "WebKit passed with three posted lines and an exact slip selection.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
