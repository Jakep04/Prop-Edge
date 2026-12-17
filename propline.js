// Set only after verifying the existing Worker on its account's workers.dev host.
const propLineHost = "https://propedge-api-sky-f722.db59th5d46.workers.dev";
const propLine = (() => {
  const enabled =
    location.origin === "https://propedgeco.github.io" &&
    /^https:\/\/propedge-api-sky-f722\.[a-z0-9-]+\.workers\.dev$/.test(propLineHost);
  const states = new Map();
  const pending = new Map(),
    asked = new Set(),
    boards = new Map();
  let generation = 0;
  function get(path) {
    if (!pending.has(path))
      pending.set(
        path,
        fetch(propLineHost + "/v1/" + path, {
          cache: "no-store",
          credentials: "omit",
          redirect: "error",
          signal: AbortSignal.timeout(4500),
        })
          .then(async (r) => {
            if (!r.ok) throw Error();
            const data = await r.json();
            const age = Date.now() - data.at;
            if (
              !["current", "delayed"].includes(data.status) ||
              !(age >= 0 && age < 600000) ||
              !Array.isArray(data.games)
            )
              return {
                games: [],
                status: data.status === "stale" ? "stale" : "unavailable",
              };
            return data;
          })
          .catch(() => ({ status: "unavailable", games: [] }))
          .finally(() => pending.delete(path)),
      );
    return pending.get(path);
  }
  function want(league, id) {
    if (
      !enabled ||
      !/^(NBA\/\d{1,10}|NFL\/\d{2}-\d{7})$/.test(league + "/" + id)
    )
      return false;
    const key = league + "/" + id;
    asked.delete(key);
    asked.add(key);
    if (asked.size > 3) asked.delete(asked.values().next().value);
    return true;
  }
  function board(league) {
    return (boards.get(league) || []).filter(
      (g) => g.until > Date.now() && Date.parse(g.startsAt) > Date.now(),
    );
  }
  function players(game) {
    const g = board(game.league).find((g) => matchGame(g, game));
    return g?.players.filter((p) => !unavailableOffer(p, g)) || [];
  }
  async function sync(primary) {
    if (!enabled) return primary;
    const serial = ++generation;
    const wanted = new Set(asked);
    for (const leg of legs) {
      const id = leg.playerId?.replace?.(/^([A-Z]{3})-/, "$1/");
      if (/^(NBA\/\d{1,10}|NFL\/\d{2}-\d{7})$/.test(id)) wanted.add(id);
    }
    const reports = new Map();
    const next = new Map(),
      events = primary.map((e) => ({ ...e, offers: [...e.offers] }));
    await Promise.all(
      ["NBA", "NFL"].map(async (league) => {
        const paths = [...wanted]
          .filter((k) => k.startsWith(league + "/"))
          .slice(0, 16);
        const [catalog, ...results] = await Promise.all(
          [league, ...paths].map(get),
        );
        reports.set(league, catalog.status);
        paths.forEach((path, i) => reports.set(path, results[i].status));
        if (!catalog.games.length) return;
        const nba = league === "NBA";
        const roster = await localJSON(nba ? "nba/index" : "nfl/roster");
        const fixtures = nba
          ? roster.fixtures
          : (await localJSON("nfl/context")).fixtures;
        const ids = new Map(roster.players.map((p) => [p.id, p]));
        const list = [];
        for (const g of catalog.games) {
          const start = Date.parse(g.startsAt);
          if (
            g.league !== league ||
            !Array.isArray(g.ids) ||
            !(start > Date.now()) ||
            new Date(start).toLocaleDateString("sv-SE", {
              timeZone: "America/New_York",
            }) !== g.date ||
            !fixtures.some(
              ([date, a, h]) => g.date === date && g.away === a && g.home === h,
            )
          )
            continue;
          const matches = primary.filter((e) => matchGame(e, g));
          if (
            matches.length > 1 ||
            (matches.length &&
              Math.abs(Date.parse(matches[0].startsAt) - start) > 900000)
          )
            continue;
          const id =
            matches[0]?.id || ["pl", league, g.date, g.away, g.home].join("-");
          const game = {
            id,
            league,
            date: g.date,
            away: g.away,
            home: g.home,
            startsAt: g.startsAt,
            until: catalog.at + 600000,
            players: [],
          };
          for (const player of new Set(g.ids)) {
            const p = ids.get(player);
            if (
              !p ||
              ![g.away, g.home].includes(p.last_recorded_team) ||
              !(nba
                ? p.records > 0 &&
                  p.last_date >= roster.season + "-10-01" &&
                  p.last_date <= roster.asof
                : p.confirmed && p.week === roster.week)
            )
              continue;
            const who = {
              player,
              team: p.last_recorded_team,
              playerName: p.name,
            };
            const pos = paths.indexOf(league + "/" + player);
            const data = results[pos];
            if (!data) {
              game.players.push(who);
              continue;
            }
            const detail = data.games.find(
              (x) =>
                matchGame(x, g) &&
                x.player === player &&
                x.startsAt === g.startsAt,
            );
            if (!Array.isArray(detail?.offers)) continue;
            const offers = [];
            for (const q of detail.offers) {
              const time = Date.parse(q.updatedAt);
              if (
                !(time <= Date.now() && Date.now() - time < 600000) ||
                !/^[a-z0-9_]+$/.test(q.market) ||
                !/^[a-z0-9_]+$/.test(q.bookId) ||
                ["caesars", "bet365", "circa"].includes(q.bookId) ||
                typeof q.book !== "string" ||
                !q.book ||
                !["Over", "Under"].includes(q.side) ||
                !Number.isFinite(q.line) ||
                !Number.isSafeInteger(q.price) ||
                Math.abs(q.price) < 100 ||
                typeof q.alternate !== "boolean"
              )
                continue;
              offers.push({
                ...who,
                league,
                event: id,
                source: "PropLine",
                book: q.book,
                bookId: q.bookId,
                market: q.market,
                side: q.side,
                line: q.line,
                price: q.price,
                alternate: q.alternate,
                updatedAt: q.updatedAt,
                expiresAt: new Date(time + 600000).toISOString(),
                destination: null,
              });
            }
            if (!offers.length) continue;
            game.players.push(who);
            let event = events.find((e) => e.id === id);
            if (!event) {
              event = {
                id,
                league,
                date: g.date,
                away: g.away,
                home: g.home,
                startsAt: g.startsAt,
                offers: [],
              };
              events.push(event);
            }
            if (Date.parse(event.startsAt) > start) event.startsAt = g.startsAt;
            for (const q of offers) {
              // Never borrow a primary provider's selection ID or replace a valid deep link.
              const conflict = (x) =>
                x.player === player &&
                x.bookId === q.bookId &&
                x.market === q.market &&
                x.side === q.side &&
                (x.line === q.line || (!x.alternate && !q.alternate));
              const prior = event.offers.filter(conflict);
              if (
                prior.some(
                  (x) =>
                    Date.parse(x.expiresAt) > Date.now() &&
                    (x.destination?.kind === "selection" ||
                      Date.parse(x.updatedAt) >= Date.parse(q.updatedAt)),
                )
              )
                continue;
              event.offers = event.offers.filter((x) => !conflict(x));
              event.offers.push(q);
            }
          }
          if (game.players.length) list.push(game);
        }
        next.set(league, list);
      }),
    );
    if (serial === generation) {
      states.clear();
      for (const [k, v] of reports) states.set(k, v);
      boards.clear();
      for (const [k, v] of next) boards.set(k, v);
    }
    return events;
  }
  function chooser(panel, game) {
    panel.querySelector(".plPlayers")?.remove();
    const pool = game ? players(game) : board(sport).flatMap(players);
    if (!pool.length) return;
    const menu = node("select", null, "search plPlayers");
    menu.setAttribute("aria-label", "PropLine player");
    menu.add(new Option("PropLine · Choose a player", ""));
    for (const p of new Map(pool.map((p) => [p.player, p])).values())
      menu.add(new Option(p.playerName + " · " + p.team, p.player));
    menu.onchange = async () => {
      const player = menu.value,
        league = sport;
      if (!want(league, player)) return;
      menu.disabled = true;
      await loadBooks(true);
      if (sport !== league || (game && !matchGame(chosenGame, game))) return;
      if (game) {
        panel.dataset.playerChoice = player;
        const e = bookEvents().find((x) => matchGame(x, game));
        if (e) panel.dataset.playerGame = e.id;
        panel.querySelector(".bookFilters select:last-of-type").value = "";
      } else {
        const filters = panel.querySelector(".bookFilters");
        for (const el of filters.querySelectorAll("select,input"))
          el.value = "";
        filters.querySelector("input").value = pool.find(
          (p) => p.player === player,
        ).playerName;
      }
      drawBooks(panel, liveBooks());
    };
    panel.querySelector(".bookFilters").before(menu);
  }
  function status(league, player) {
    if (!enabled) return "";
    const state =
      states.get(league) === "current"
        ? states.get(league + "/" + player) || "current"
        : states.get(league);
    return state && state !== "current" ? "PropLine · " + state : "";
  }
  return { enabled, sync, want, board, players, chooser, status };
})();

// The lab uses a sportsbook threshold only as a reference for the user's sample.
function drawLabQuotes() {
  const input = $("manualName");
  if (!input) return;
  let box = $("labQuotes");
  if (!box) {
    box = node("div");
    box.id = "labQuotes";
    input.closest("label").before(box);
  }
  box.replaceChildren();
  const offers = liveBooks().filter((q) => (q.league || "NFL") === sport);
  if (!offers.length) return;
  const pick = node("select", null, "search");
  pick.setAttribute("aria-label", "Sportsbook reference line");
  pick.add(new Option("Use a sportsbook line for comparison", ""));
  offers.forEach((q, i) =>
    pick.add(
      new Option(
        q.playerName + " · " + marketLabel(q.market) + " · " + quoteLabel(q),
        String(i),
      ),
    ),
  );
  pick.onchange = () => {
    const q = offers[pick.value];
    if (!q || !liveBooks().includes(q)) return;
    $("logs").value = "";
    input.value = q.playerName + " · " + marketLabel(q.market);
    $("line").value = q.line;
    $("line").dispatchEvent(new Event("input"));
  };
  box.append(
    pick,
    node(
      "small",
      "Reference only · Enter game values to calculate a historical average.",
    ),
  );
}
