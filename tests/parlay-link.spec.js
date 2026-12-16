const { test, expect } = require("@playwright/test");
// Synthetic IDs for offline serialization checks only. No URL is opened.
function sample() {
  const now = Date.now(),
    time = (ms) => new Date(now + ms).toISOString(),
    start = time(3600000);
  const picks = ["Over", "Under"].map((side, i) => ({
    event: "event" + i,
    playerId: "player" + i,
    market: "passing_yards",
    side,
    line: i ? 211 : 220.5,
    price: -110,
    expiresAt: time(60000),
    bookId: "fanduel",
    book: "FanDuel",
  }));
  const market = { id: "market", metric: "passing", segment: "full" };
  const selections = picks.map((p, i) => ({
    id: "MRKT_test" + i,
    type: "prop",
    event: { league: "NFL", id: "game" + i, startTime: start },
    propDetails: { playerId: "person" + i, metricSpecialId: market.metric },
    marketId: market.id,
    segmentId: market.segment,
    position: p.side,
    betPlaceAvailability: { fd: true },
    lineAvailability: { fd: [p.line] },
    prices: { fd: [{ line: p.line, odds: p.price }] },
  }));
  const catalog = {
    book: {
      id: "BOOK_test",
      abbr: "fd",
      name: "FanDuel",
      status: "active",
      betPlaceStatus: { iOS: "betSlipCreation" },
    },
    events: new Map(
      picks.map((p, i) => [p.event, { id: selections[i].event.id, start }]),
    ),
    players: new Map(
      picks.map((p, i) => [p.playerId, selections[i].propDetails.playerId]),
    ),
    markets: new Map([["passing_yards", market]]),
    selections,
    fetchedAt: time(-1),
    expiresAt: time(60000),
  };
  return { picks, catalog, now };
}
test("preserve every exact selection and explicit line in slip order", async () => {
  const { parlayCandidate } = await import("../scripts/parlay-link.mjs");
  const { picks, catalog, now } = sample();
  const url = new URL(parlayCandidate(picks.reverse(), catalog, now));
  expect(url.origin).toBe("https://ui.sharpsports.io");
  expect(url.pathname).toBe("/place/parlay/BOOK_test");
  expect(url.searchParams.get("marketSelection")).toBe("MRKT_test1,MRKT_test0");
  expect(url.searchParams.get("line")).toBe("211,220.5");
});
test("reject the whole candidate if any selection is unverifiable", async () => {
  const { parlayCandidate } = await import("../scripts/parlay-link.mjs");
  for (const change of [
    (p) => p.pop(),
    (p) => p.push(p[0]),
    (p) => (p[1].bookId = "another"),
    (p) => (p[1].side = "Over"),
    (p) => (p[1].line = 200),
    (p) => (p[1].price = -120),
    (p) => (p[1].expiresAt = new Date(0).toISOString()),
    (p, c) => c.selections.pop(),
    (p, c) => c.selections.push(c.selections[1]),
    (p, c) => (c.selections[1].id = c.selections[0].id),
    (p, c) => (c.selections[1].lineAvailability.fd = []),
    (p, c) => (c.selections[1].betPlaceAvailability.fd = false),
    (p, c) => (c.selections[1].segmentId = "quarter"),
    (p, c) => c.players.clear(),
    (p, c) => (c.book.betPlaceStatus.iOS = "unsupported"),
    (p, c) => (c.expiresAt = new Date(0).toISOString()),
    (p, c) => {
      c.selections[1].event.id = "game0";
      c.events.set(p[1].event, c.events.get(p[0].event));
    },
  ]) {
    const { picks, catalog, now } = sample();
    change(picks, catalog);
    expect(parlayCandidate(picks, catalog, now)).toBeNull();
  }
});
