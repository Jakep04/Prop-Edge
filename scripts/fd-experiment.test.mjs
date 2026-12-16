import { test } from "node:test";
import assert from "node:assert/strict";
import { candidate } from "./fd-experiment.mjs";
// Offline synthetic fixtures only. No sportsbook requests.
const now = Date.now(),
  iso = (delta) => new Date(now + delta).toISOString();
function fixture(n, event = "game" + n) {
  const marketId = "42." + n,
    selectionId = String(n);
  const links = {
    marketId,
    selectionId,
    selection:
      "https://sportsbook.fanduel.com/addToBetslip?marketId=" +
      marketId +
      "&selectionId=" +
      selectionId,
  };
  return {
    event,
    player: "fixture" + n,
    market: "passing_yards",
    line: n,
    side: "Over",
    price: -110,
    bookId: "fanduel",
    links,
    updatedAt: iso(-1000),
    expiresAt: iso(20000),
    alternate: n === 2,
  };
}
const a = fixture(1),
  b = fixture(2);
const game = (q) => ({ id: q.event, startsAt: iso(500000), offers: [q] });
for (const second of [b, fixture(2, a.event)]) {
  test("preserves both pairs for " + second.event, () => {
    const events =
      second === b ? [game(a), game(b)] : [{ ...game(a), offers: [a, second] }];
    const url = new URL(candidate([a, second], events, now));
    assert.deepEqual(
      [...url.searchParams],
      [
        ["marketId[0]", "42.1"],
        ["selectionId[0]", "1"],
        ["marketId[1]", "42.2"],
        ["selectionId[1]", "2"],
      ],
    );
  });
}
test("rejects stale, changed, ambiguous, incomplete or duplicate legs", () => {
  for (const change of [
    { price: 120 },
    { line: 3 },
    { side: "Under" },
    { bookId: "other" },
    { links: null },
    { links: a.links },
    { expiresAt: iso(0) },
    { updatedAt: iso(1) },
    { player: "other" },
    { market: "other" },
    { links: { ...b.links, selectionId: "1" } },
  ]) {
    assert.equal(
      candidate([a, b], [game(a), game({ ...b, ...change })], now),
      null,
    );
  }
  assert.equal(candidate([a, b], [game(a)], now), null);
  assert.equal(candidate([a, a], [game(a)], now), null);
  assert.equal(
    candidate([a, b], [game(a), { ...game(b), offers: [b, b] }], now),
    null,
  );
});
