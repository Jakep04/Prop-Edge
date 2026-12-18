const { test, expect } = require("@playwright/test");
const http = require("node:http");

// A real origin outage still lets WebKit dispatch fetch events to the service
// worker. WebKit's protocol-level offline switch can stop navigation earlier.
test("installed Pages shell survives navigation during an origin outage", async ({
  page,
  baseURL,
}) => {
  let down = false;
  const server = http.createServer(async (req, res) => {
    if (down) return req.socket.destroy();
    const path = req.url.slice("/Prop-Edge".length);
    if (!req.url.startsWith("/Prop-Edge/")) return res.writeHead(404).end();
    try {
      const r = await fetch(baseURL + path);
      const body = Buffer.from(await r.arrayBuffer());
      res.writeHead(r.status, {
        "Content-Type":
          r.headers.get("content-type") || "application/octet-stream",
      });
      res.end(body);
    } catch {
      res.writeHead(502).end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const origin = "http://127.0.0.1:" + server.address().port + "/Prop-Edge/";
    await page.goto(origin);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect
      .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
      .toBeTruthy();
    // Isolate cache inspection from WebKit's failing socket pool. Compare
    // the same installed entries before and after the disconnected interaction.
    const installedFiles = () =>
      page.evaluate(async () => {
        const names = await caches.keys();
        const name = "prop-edge-v39";
        if (!names.includes(name)) throw Error("Installed shell missing");
        const cache = await caches.open(name);
        return (await cache.keys()).map((r) => r.url).sort();
      });
    const before = await installedFiles();
    expect(before).toContain(origin);
    expect(
      before.some(
        (url) => url.includes("/data/") || url.includes("workers.dev"),
      ),
    ).toBe(false);
    down = true;
    await page.goto(origin + "?source=home", { waitUntil: "domcontentloaded" });
    await expect(page.locator("#homeSearch")).toBeVisible();
    await page.locator("#nbaLoad").click();
    await expect(page.locator("#intelSport")).toHaveText("NBA");
    await expect(page.locator(".tapOffer")).toHaveCount(0);
    await expect(page.locator("#gamePreview")).toContainText(
      "Schedule unavailable.",
    );
    // The page remains open. Restore origin reachability only after verifying
    // offline UI, and do not reload or reinstall the worker.
    down = false;
    const after = await installedFiles();
    expect(
      after.some(
        (url) => url.includes("/data/") || url.includes("workers.dev"),
      ),
    ).toBe(false);
    expect(after).toEqual(before);
  } finally {
    server.close();
    server.closeAllConnections();
  }
});
