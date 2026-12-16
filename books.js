// Read the app's rendered comparison control. No provider requests in the browser.
let bookEvent,
  pendingBooks,
  nextFetch = 0,
  expiryWatch;
async function loadBooks() {
  if (!pendingBooks || Date.now() >= nextFetch) {
    nextFetch = Date.now() + 60000;
    pendingBooks = readBooks()
      .catch(() => null)
      .then((event) => {
        bookEvent = event;
        refreshBooks();
        return event;
      });
  }
  return pendingBooks;
}
async function readBooks() {
  const response = await fetch("./data/nfl-lines.html", {
    cache: "no-cache",
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) return null;
  const card = new DOMParser()
    .parseFromString(await response.text(), "text/html")
    .querySelector("section[data-id]");
  if (!card) return null;
  const { id, start: startsAt, away, home, date } = card.dataset;
  if (
    !/^[0-9a-f]{32}$/.test(id) ||
    !(Date.parse(startsAt) > Date.now()) ||
    new Date(startsAt).toLocaleDateString("sv-SE", {
      timeZone: "America/New_York",
    }) !== date
  )
    return null;
  const [roster, context] = await Promise.all([
    localJSON("nfl/roster"),
    localJSON("nfl/context"),
  ]);
  if (
    !context.fixtures.some(
      ([day, a, h]) => day === date && a === away && h === home,
    )
  )
    return null;
  const valid = new Map(
    roster.players
      .filter(
        (p) =>
          p.confirmed &&
          p.week === roster.week &&
          [away, home].includes(p.last_recorded_team),
      )
      .map((p) => [p.id, p]),
  );
  const offers = [];
  for (const { dataset: q } of card.querySelectorAll("option")) {
    const p = valid.get(q.player);
    if (
      !p ||
      p.name !== q.name ||
      p.last_recorded_team !== q.team ||
      !q.provider ||
      !q.line ||
      !q.price ||
      !(Date.parse(q.expires) <= Date.parse(q.updated) + 900000)
    )
      continue;
    offers.push({
      event: id,
      player: q.player,
      playerName: p.name,
      team: q.team,
      market: q.market,
      book: q.book,
      bookId: q.provider,
      side: q.side,
      line: Number(q.line),
      price: Number(q.price),
      alternate: q.alt === "1",
      updatedAt: q.updated,
      expiresAt: q.expires,
    });
  }
  const event = { id, startsAt, date, away, home, offers };
  event.offers = [...new Set(offers.map((q) => q.player))].flatMap((id) =>
    currentOffers({ id, propEvent: event }),
  );
  return event;
}
function liveBooks() {
  const now = Date.now();
  return Date.parse(bookEvent?.startsAt) > now
    ? bookEvent.offers.filter((q) => Date.parse(q.expiresAt) > now)
    : [];
}
function refreshBooks() {
  clearTimeout(expiryWatch);
  const offers = liveBooks();
  for (const panel of document.querySelectorAll(".bookLab"))
    drawBooks(panel, offers);
  if (offers.length)
    expiryWatch = setTimeout(
      refreshBooks,
      Math.max(
        1,
        Math.min(
          Date.parse(bookEvent.startsAt),
          ...offers.map((q) => Date.parse(q.expiresAt)),
        ) -
          Date.now() +
          1,
      ),
    );
  if (typeof renderLegs === "function") {
    renderLegs();
    renderSaved();
  }
}
function setupLab(panel) {
  const intro = node("small", null, "muted"),
    filters = node("div", null, "bookFilters"),
    input = node("input", null, "search"),
    rows = node("div", null, "bookRows");
  input.type = "search";
  input.placeholder = "Search quoted players";
  input.setAttribute("aria-label", input.placeholder);
  filters.append(input);
  for (const label of ["Game", "Team", "Sportsbook", "Common props"]) {
    const select = node("select", null, "search");
    select.setAttribute("aria-label", label);
    filters.append(select);
  }
  panel.append(intro, filters, rows);
  filters.oninput = () => drawBooks(panel, liveBooks());
  panel.ontoggle = () => {
    if (panel.open) loadBooks();
  };
  drawBooks(panel, liveBooks());
}
function drawBooks(panel, offers) {
  const filters = panel.querySelector(".bookFilters");
  if (!filters) return;
  const [input, game, team, book, market] = filters.children;
  const list = panel.querySelector(".bookRows");
  list.replaceChildren();
  filters.hidden = !offers.length;
  panel.querySelector("small").textContent = offers.length
    ? "NFL · The Odds API · Check prices before use"
    : "No current NFL player lines. Player history is still available.";
  if (!offers.length) return;
  function options(el, labels, first) {
    const before = el.value;
    const choices = [...new Set(labels)]
      .sort()
      .map((k) => new Option(el === market ? marketLabel(k) : k, k));
    if (first) choices.unshift(new Option(first, ""));
    el.replaceChildren(...choices);
    if ([...el.options].some((o) => o.value === before)) el.value = before;
  }
  options(game, [eventLabel(bookEvent)]);
  options(team, [bookEvent.away, bookEvent.home], "All teams");
  options(
    book,
    offers.map((q) => q.book),
    "All books",
  );
  options(
    market,
    offers.map((q) => q.market),
    "Common props",
  );
  const groups = new Map();
  for (const q of offers) {
    if (
      (team.value && team.value !== q.team) ||
      (book.value && book.value !== q.book) ||
      (market.value && market.value !== q.market) ||
      !normalize(q.playerName).includes(normalize(input.value.trim()))
    )
      continue;
    const key = q.player + ":" + q.market;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(q);
  }
  if (!groups.size) list.append(node("p", "No matching lines."));
  for (const qs of groups.values()) {
    const first = qs[0],
      title =
        first.playerName +
        " · " +
        first.team +
        " · " +
        marketLabel(first.market);
    const group = disclosure(
      title + " · " + new Set(qs.map((q) => q.book)).size + " books",
    );
    group.ontoggle = () => {
      if (!group.open || group.children.length > 1) return;
      const distinct = new Set(qs.map((q) => q.line));
      if (distinct.size > 1)
        group.append(
          node(
            "small",
            "Different lines · prices compared at the same line and side",
          ),
        );
      const link = action(
        "Chart & compare",
        () =>
          openRef({
            league: "NFL",
            kind: "player",
            id: first.player,
            market: first.market,
          }),
        "jump",
      );
      group.append(link);
      const alt = disclosure("Alternate lines");
      const thresholds = [
        ...new Set(qs.filter((q) => q.alternate).map((q) => q.line)),
      ].sort((a, b) => a - b);
      if (thresholds.length > 3) {
        const choose = node("select", null, "search");
        choose.setAttribute("aria-label", "Alternate threshold");
        choose.append(
          new Option("All alternate lines", ""),
          ...thresholds.map((n) => new Option(String(n), String(n))),
        );
        choose.onchange = () => {
          for (const row of alt.querySelectorAll(".bookPick"))
            row.hidden =
              !!choose.value &&
              row.querySelector("button").quote.line !== Number(choose.value);
        };
        alt.append(choose);
      }
      for (const q of qs
        .slice()
        .sort(
          (a, b) =>
            a.line - b.line ||
            a.side.localeCompare(b.side) ||
            b.price - a.price,
        )) {
        const row = node("div", null, "bookPick");
        const add = action("", () => toggleBookPick(q), "bookToggle");
        add.quote = q;
        const name = node("strong", quoteLabel(q));
        const time = node(
          "small",
          (bestPrice(q, qs) ? "Best price · " : "") +
            new Date(q.updatedAt).toLocaleTimeString(),
        );
        const info = node("div");
        info.append(name, time);
        row.append(info, add);
        (q.alternate ? alt : group).append(row);
      }
      if (alt.children.length > 1) group.append(alt);
      updateBookButtons();
    };
    list.append(group);
  }
}
function eventLabel(event) {
  return event.away + " @ " + event.home + " · " + event.date;
}
function legMatch(p, q) {
  return (
    p.event === q.event &&
    p.playerId === "NFL-" + q.player &&
    p.market === q.market
  );
}
function samePick(p, q) {
  return (
    legMatch(p, q) &&
    p.line === q.line &&
    p.side === q.side &&
    p.book === q.book &&
    p.price === q.price &&
    (!p.bookId || p.bookId === q.bookId)
  );
}
function toggleBookPick(q) {
  if (!liveBooks().includes(q)) {
    refreshBooks();
    return;
  }
  const i = legs.findIndex((p) => legMatch(p, q));
  if (i >= 0 && samePick(legs[i], q)) legs.splice(i, 1);
  else {
    const pick = {
      name: q.playerName + " · " + marketLabel(q.market),
      playerId: "NFL-" + q.player,
      market: q.market,
      side: q.side,
      line: q.line,
      mean: null,
      book: q.book,
      bookId: q.bookId,
      event: q.event,
      matchup: eventLabel(bookEvent),
      price: q.price,
      expiresAt: q.expiresAt,
    };
    if (i >= 0) legs[i] = pick;
    else legs.push(pick);
  }
  renderLegs();
}
function setProfileAction(b) {
  if (!b.quote) return;
  const prior = legs.find((p) => legMatch(p, b.quote));
  const verb = prior
    ? samePick(prior, b.quote)
      ? "Remove"
      : "Replace"
    : "Add";
  const label = verb + " " + b.pickLabel;
  b.querySelector("strong").textContent = label;
  b.setAttribute("aria-label", label);
}
function updateBookButtons() {
  for (const b of document.querySelectorAll(".pickButtons button"))
    setProfileAction(b);
  for (const b of document.querySelectorAll(".bookToggle")) {
    const q = b.quote,
      prior = legs.find((p) => legMatch(p, q)),
      selected = prior && samePick(prior, q);
    b.textContent = selected ? "Remove" : prior ? "Replace" : "Add";
    b.setAttribute("aria-pressed", String(!!selected));
    b.setAttribute(
      "aria-label",
      b.textContent +
        " " +
        q.playerName +
        " " +
        marketLabel(q.market) +
        " " +
        quoteLabel(q),
    );
  }
}
function priceText(price) {
  return Number.isFinite(price) ? (price > 0 ? "+" : "") + price : "";
}
function legStatus(p) {
  if (!p.book) return "No verified sportsbook offer";
  if (Date.parse(p.expiresAt) <= Date.now()) return "Stale · check book";
  const offers = liveBooks().filter(
    (q) => legMatch(p, q) && q.book === p.book && q.side === p.side,
  );
  if (offers.some((q) => samePick(p, q))) return "";
  return offers.length
    ? "Line or price changed · review"
    : "Offer unavailable · check book";
}
