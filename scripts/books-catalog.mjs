// The Odds API retains its espnbet key for the rebranded theScore Bet.
const names = {
  fanduel: "FanDuel",
  draftkings: "DraftKings",
  espnbet: "theScore Bet",
};
export const bookmakers = Object.keys(names).join(",");
export function selectedBooks(event) {
  return {
    ...event,
    bookmakers: (event.bookmakers || [])
      .filter((b) => Object.hasOwn(names, b.key))
      .map((b) => ({ ...b, title: names[b.key] })),
  };
}
// Three scheduled h2h updates for two sports per UTC day.
export const dailyMoneylines = 6;
