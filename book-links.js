// Only pass through links supplied on this exact provider outcome or event.
// Saved slips never supply URLs. Multi-leg links are assembled separately below.
function fanDuelDestination(bookId, links) {
  if (bookId !== "fanduel" || !links) return null;
  function accepted(raw) {
    if (
      typeof raw !== "string" ||
      raw.length > 1024 ||
      !raw.startsWith("https://sportsbook.fanduel.com/") ||
      /[\s\\#]/.test(raw)
    )
      return null;
    try {
      const url = new URL(raw);
      return url.href === raw && url.origin === "https://sportsbook.fanduel.com"
        ? url
        : null;
    } catch {
      return null;
    }
  }
  const pick = accepted(links.selection);
  if (pick?.pathname === "/addToBetslip") {
    const params = pick.searchParams;
    const market = params.get("marketId"),
      selection = params.get("selectionId");
    if (
      [...params].length === 2 &&
      /^\d+\.\d+$/.test(market) &&
      /^\d+$/.test(selection) &&
      selection === String(links.selectionId) &&
      (!links.marketId || String(links.marketId) === market)
    )
      return { kind: "selection", url: links.selection };
  }
  const event = accepted(links.game);
  if (
    event &&
    !event.search &&
    /^\d+$/.test(links.gameId) &&
    /^\/football\/nfl\/[a-z0-9%_-]+$/i.test(event.pathname) &&
    event.pathname.endsWith("-" + links.gameId)
  )
    return { kind: "event", url: links.game };
  return null;
}
if (typeof module !== "undefined") module.exports = fanDuelDestination;

function fanDuelPair(q) {
  if (q.bookId !== "fanduel" || q.destination?.kind !== "selection")
    return null;
  const selection = q.destination.url;
  try {
    const params = new URL(selection).searchParams;
    const marketId = params.get("marketId"),
      selectionId = params.get("selectionId");
    if (
      fanDuelDestination(q.bookId, { selection, marketId, selectionId })
        ?.kind === "selection"
    )
      return [marketId, selectionId];
  } catch {
    /* Ignore malformed links. */
  }
  return null;
}

// Save only the numeric pair, never a URL. Revalidate it against the published offer.
function selectionKey(q) {
  return fanDuelPair(q)?.join(":");
}
function matchesSelection(p, q) {
  return p.selectionKey === undefined
    ? !q.requiresSelection
    : p.selectionKey === selectionKey(q);
}

// Observed on two iPhone slips. This indexed format is undocumented.
// Resolve every leg from current provider records, never from stored URLs.
function fanDuelParlay(picks, offers, now = Date.now()) {
  if (picks.length < 2) return null;
  const url = new URL("https://sportsbook.fanduel.com/addToBetslip");
  const seen = new Set(),
    markets = new Set();
  const counts = new Map();
  for (const q of offers) {
    const ids = fanDuelPair(q);
    if (ids) counts.set(ids.join(":"), (counts.get(ids.join(":")) || 0) + 1);
  }
  for (const [i, p] of picks.entries()) {
    if (p.bookId !== "fanduel" || !(Date.parse(p.expiresAt) > now)) return null;
    const matches = offers.filter(
      (q) =>
        legMatch(p, q) &&
        q.bookId === p.bookId &&
        q.side === p.side &&
        q.line === p.line &&
        matchesSelection(p, q),
    );
    if (matches.length !== 1) return null;
    const q = matches[0],
      ids = fanDuelPair(q),
      key = JSON.stringify([q.event, q.player, q.market]);
    if (
      !ids ||
      !samePick(p, q) ||
      p.matchup !== eventLabel(quoteEvent(q)) ||
      !(Date.parse(q.updatedAt) <= now && now < Date.parse(q.expiresAt)) ||
      seen.has(key) ||
      markets.has(ids[0]) ||
      counts.get(ids.join(":")) !== 1
    )
      return null;
    seen.add(key);
    markets.add(ids[0]);
    url.searchParams.set("marketId[" + i + "]", ids[0]);
    url.searchParams.set("selectionId[" + i + "]", ids[1]);
  }
  return url.href;
}
