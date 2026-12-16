// Only pass through links supplied on this exact provider outcome or event.
// Never combine selections, infer a destination, or read links from saved slips.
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
