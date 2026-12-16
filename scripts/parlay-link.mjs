// Offline preflight only. Do not expose an untested link in the app.
// https://docs.sharpsports.io/docs/straight-to-sportsbook
// A trusted provider adapter must supply the fresh book, selections and exact
// cross-provider IDs. Neither localStorage nor The Odds API supplies these IDs.
export function parlayCandidate(picks, catalog, now = Date.now()) {
  const { book, events, players, markets, selections, fetchedAt, expiresAt } =
    catalog || {};
  if (
    !Array.isArray(picks) ||
    picks.length < 2 ||
    book?.abbr !== "fd" ||
    book.name !== "FanDuel" ||
    book.status !== "active" ||
    book.betPlaceStatus?.iOS !== "betSlipCreation" ||
    !/^BOOK_[A-Za-z0-9_-]+$/.test(book.id) ||
    !Array.isArray(selections) ||
    !(
      Date.parse(fetchedAt) <= now &&
      now < Date.parse(expiresAt) &&
      now - Date.parse(fetchedAt) < 900000
    )
  )
    return null;
  const ids = new Set(),
    lines = [],
    games = new Set();
  for (const p of picks) {
    if (
      p?.bookId !== "fanduel" ||
      p.book !== book.name ||
      !["Over", "Under"].includes(p.side) ||
      !Number.isFinite(p.line) ||
      !Number.isInteger(p.price) ||
      Math.abs(p.price) < 100 ||
      !(Date.parse(p.expiresAt) > now)
    )
      return null;
    const event = events?.get(p.event),
      player = players?.get(p.playerId),
      market = markets?.get(p.market);
    if (
      !event ||
      !player ||
      !market?.id ||
      !market.metric ||
      !market.segment ||
      !(Date.parse(event.start) > now)
    )
      return null;
    // Same-game eligibility cannot be inferred from per-selection availability.
    if (games.has(event.id)) return null;
    games.add(event.id);
    const candidates = selections.filter(
      (s) =>
        s?.type === "prop" &&
        s.event?.league === "NFL" &&
        s.event.id === event.id &&
        Date.parse(s.event.startTime) === Date.parse(event.start) &&
        s.propDetails?.playerId === player &&
        s.propDetails.metricSpecialId === market.metric &&
        s.marketId === market.id &&
        s.segmentId === market.segment &&
        s.position === p.side &&
        s.betPlaceAvailability?.fd === true &&
        Array.isArray(s.lineAvailability?.fd) &&
        s.lineAvailability.fd.includes(p.line) &&
        Array.isArray(s.prices?.fd) &&
        s.prices.fd.some(
          (price) => price?.line === p.line && price.odds === p.price,
        ),
    );
    if (candidates.length !== 1) return null;
    const { id } = candidates[0];
    if (!/^MRKT_[A-Za-z0-9_-]+$/.test(id) || ids.has(id)) return null;
    ids.add(id);
    lines.push(String(p.line));
  }
  // Pass every threshold explicitly, including main lines, in pick order.
  return (
    "https://ui.sharpsports.io/place/parlay/" +
    book.id +
    "?marketSelection=" +
    [...ids].join(",") +
    "&line=" +
    lines.join(",")
  );
}
