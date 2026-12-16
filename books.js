// Read the app's rendered comparison control. No provider requests in the browser.
let bookEvent,
  pendingBooks,
  nextFetch = 0,
  expiryWatch;
async function loadBooks(force = false) {
  if (force || !pendingBooks || Date.now() >= nextFetch) {
    nextFetch = Date.now() + 60000;
    const request = readBooks()
      .catch(() => null)
      .then((event) => {
        if (pendingBooks !== request) return pendingBooks;
        bookEvent = event;
        refreshBooks();
        return event;
      });
    pendingBooks = request;
  }
  return pendingBooks;
}
async function readBooks() {
  const response = await fetch("./data/nfl-lines.html", {
    cache: "no-cache",
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) return null;
  const cards = new DOMParser()
    .parseFromString(await response.text(), "text/html")
    .querySelectorAll("section[data-id]");
  if (!cards.length) return null;
  const [roster, context] = await Promise.all([
    localJSON("nfl/roster"),
    localJSON("nfl/context"),
  ]);
  const events = Array.from(cards, (card) =>
    readBookCard(card, roster, context),
  ).filter(Boolean);
  if (!events.length || new Set(events.map((e) => e.id)).size !== events.length)
    return null;
  const [first, ...additional] = events;
  return { ...first, additional };
}
function bookEvents(first = bookEvent) {
  return first ? [first, ...(first.additional || [])] : [];
}
function quoteEvent(q) {
  return bookEvents().find((e) => e.id === q.event);
}
function readBookCard(card, roster, context) {
  const { id, start: startsAt, away, home, date } = card.dataset;
  if (
    !/^[0-9a-f]{32}$/.test(id) ||
    !(Date.parse(startsAt) > Date.now()) ||
    new Date(startsAt).toLocaleDateString("sv-SE", {
      timeZone: "America/New_York",
    }) !== date
  )
    return null;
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
    let destination = null;
    if (q.links) {
      try {
        destination = fanDuelDestination(q.provider, JSON.parse(q.links));
      } catch {
        /* A malformed optional link never removes a valid quote. */
      }
    }
    offers.push({
      destination,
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
  // A single threshold can arrive through both main and alternate feeds.
  // Suppress competing live IDs before currentOffers collapses duplicate rows.
  const destinations = new Map();
  for (const q of offers) {
    if (
      q.destination?.kind !== "selection" ||
      !(Date.parse(q.expiresAt) > Date.now())
    )
      continue;
    const key = JSON.stringify([q.player, q.market, q.line, q.side, q.bookId]);
    const rows = destinations.get(key) || [];
    rows.push(q);
    destinations.set(key, rows);
  }
  for (const rows of destinations.values()) {
    if (new Set(rows.map((q) => q.destination.url)).size > 1)
      for (const q of rows) q.destination = null;
  }
  const event = { id, startsAt, date, away, home, offers };
  event.offers = [...new Set(offers.map((q) => q.player))].flatMap((id) =>
    currentOffers({ id, propEvent: event }),
  );
  return event;
}
function liveBooks() {
  const now = Date.now();
  return bookEvents().flatMap((e) =>
    Date.parse(e.startsAt) > now
      ? e.offers.filter(
          (q) => q.event === e.id && Date.parse(q.expiresAt) > now,
        )
      : [],
  );
}
function refreshBooks() {
  clearTimeout(expiryWatch);
  const offers = liveBooks();
  for (const panel of document.querySelectorAll(".bookLab"))
    drawBooks(panel, offers, true);
  if (offers.length)
    expiryWatch = setTimeout(
      refreshBooks,
      Math.max(
        1,
        Math.min(
          ...offers.map((q) => Date.parse(quoteEvent(q).startsAt)),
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
  const quick = node("div", null, "commonProps");
  quick.setAttribute("role", "group");
  quick.setAttribute("aria-label", "Common props shortcuts");
  panel.append(intro, filters, quick, rows);
  filters.oninput = () => drawBooks(panel, liveBooks());
  panel.ontoggle = () => {
    if (panel.open) loadBooks();
  };
  drawBooks(panel, liveBooks());
}
function drawBooks(panel, offers, restoring = false) {
  const filters = panel.querySelector(".bookFilters");
  if (!filters) return;
  const [input, game, team, book, market] = filters.children;
  const list = panel.querySelector(".bookRows");
  const expanded = new Map();
  if (restoring) {
    for (const group of list.children) {
      if (group.open && group.view) expanded.set(group.offerKey, group.view());
    }
  }
  list.replaceChildren();
  const quick = panel.querySelector(".commonProps");
  quick.replaceChildren();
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
  const events = [...new Set(offers.map(quoteEvent))];
  options(
    game,
    events.map(eventLabel),
    events.length > 1 ? "All games" : undefined,
  );
  if (game.value)
    offers = offers.filter((q) => eventLabel(quoteEvent(q)) === game.value);
  options(
    team,
    offers.flatMap((q) => [quoteEvent(q).away, quoteEvent(q).home]),
    "All teams",
  );
  options(
    book,
    offers.map((q) => q.book),
    "All books",
  );
  options(
    market,
    offers.map((q) => q.market),
    "All props",
  );
  if (panel.id === "builderLab") {
    for (const [key, label] of [
      ["passing_yards", "Pass yds"],
      ["rushing_yards", "Rush yds"],
      ["receiving_yards", "Rec yds"],
    ]) {
      if (!offers.some((q) => q.market === key)) continue;
      const b = action(label, () => {
        market.value = market.value === key ? "" : key;
        drawBooks(panel, liveBooks());
      });
      b.setAttribute("aria-pressed", String(market.value === key));
      quick.append(b);
    }
  }
  const groups = new Map();
  for (const q of offers) {
    if (
      (team.value && team.value !== q.team) ||
      (book.value && book.value !== q.book) ||
      (market.value && market.value !== q.market) ||
      !normalize(q.playerName).includes(normalize(input.value.trim()))
    )
      continue;
    const key = q.event + ":" + q.player + ":" + q.market;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(q);
  }
  if (!groups.size) list.append(node("p", "No matching lines."));
  for (const qs of groups.values()) {
    const first = qs[0],
      title =
        first.playerName +
        " · " +
        (events.length > 1 ? eventLabel(quoteEvent(first)) : first.team) +
        " · " +
        marketLabel(first.market);
    const count = new Set(qs.map((q) => q.book)).size;
    const group = disclosure(
      title + " · " + count + (count === 1 ? " book" : " books"),
    );
    group.offerKey = JSON.stringify([first.event, first.player, first.market]);
    const previous = expanded.get(group.offerKey);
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
        () => {
          const reference = qs.find(
            (q) =>
              (!side || q.side === side) &&
              (alt.hidden ||
                !alt.open ||
                !threshold ||
                (q.alternate && q.line === Number(threshold))),
          );
          if (reference) openOfferChart(reference, link, true);
        },
        "jump",
      );
      group.append(link);
      const alt = disclosure("Alternate lines");
      const sideFilter = node("div", null, "commonProps offerSides");
      const sides = new Set(qs.map((q) => q.side));
      let side =
          sides.size > 1 && sides.has(previous?.side) ? previous.side : "",
        threshold = "";
      group.view = () => ({ side, threshold, alternates: alt.open });
      function filterRows() {
        for (const row of group.querySelectorAll(".bookPick")) {
          const quote = row.querySelector(".bookToggle").quote;
          row.hidden = !!(
            (side && side !== quote.side) ||
            (quote.alternate && threshold && quote.line !== Number(threshold))
          );
        }
        for (const b of sideFilter.children)
          b.setAttribute("aria-pressed", String(b.value === side));
        alt.hidden = !qs.some((q) => q.alternate && (!side || q.side === side));
        if (
          alt.open &&
          !alt.hidden &&
          !alt.querySelector(".bookPick:not([hidden])")
        ) {
          alt.append(noLine);
          link.disabled = true;
        } else {
          noLine.remove();
          link.disabled = false;
        }
      }
      alt.ontoggle = filterRows;
      const noLine = node(
        "small",
        "No matching alternate. Choose another threshold.",
      );
      if (panel.id === "builderLab" && sides.size > 1) {
        for (const value of ["", "Over", "Under"]) {
          const b = action(value || "Both", () => {
            side = value;
            filterRows();
          });
          b.value = value;
          sideFilter.append(b);
        }
        group.append(sideFilter);
      }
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
        if (
          previous?.threshold &&
          thresholds.includes(Number(previous.threshold))
        ) {
          choose.value = threshold = previous.threshold;
        }
        choose.onchange = () => {
          threshold = choose.value;
          filterRows();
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
        const info = action(
          "",
          () => openOfferChart(q, info, false),
          "bookChart",
        );
        info.offer = q;
        info.setAttribute(
          "aria-label",
          "Chart " +
            q.playerName +
            " " +
            marketLabel(q.market) +
            " " +
            quoteLabel(q),
        );
        info.append(name, time, node("span", "Chart ›"));
        row.append(info, add);
        (q.alternate ? alt : group).append(row);
      }
      if (alt.children.length > 1) {
        group.append(alt);
        alt.open = !!previous?.alternates;
      }
      filterRows();
      updateBookButtons();
    };
    list.append(group);
    if (previous) {
      group.open = true;
      group.ontoggle();
    }
  }
}
function openOfferChart(quote, button, compare) {
  if (!liveBooks().includes(quote)) {
    refreshBooks();
    return;
  }
  const page = button.closest("#parlay") ? "parlay" : "research";
  const origin = {
    page,
    button,
    scroll: window.scrollY,
    top: button.getBoundingClientRect().top,
    quote,
    pick: bookedLeg(quote),
    compare,
    builderOpen: $("builderLab").open,
  };
  openRef({ league: "NFL", kind: "player", id: quote.player, origin });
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
function bookedLeg(q) {
  return {
    name: q.playerName + " · " + marketLabel(q.market),
    playerId: "NFL-" + q.player,
    market: q.market,
    side: q.side,
    line: q.line,
    mean: null,
    book: q.book,
    bookId: q.bookId,
    event: q.event,
    matchup: eventLabel(quoteEvent(q)),
    price: q.price,
    expiresAt: q.expiresAt,
  };
}
function toggleBookPick(q) {
  if (!liveBooks().includes(q)) {
    refreshBooks();
    return;
  }
  const i = legs.findIndex((p) => legMatch(p, q));
  if (i >= 0 && samePick(legs[i], q)) legs.splice(i, 1);
  else {
    const pick = bookedLeg(q);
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
  if (!(Date.parse(p.expiresAt) > Date.now())) return "Stale · check book";
  const offers = liveBooks().filter(
    (q) =>
      legMatch(p, q) &&
      q.book === p.book &&
      (!p.bookId || p.bookId === q.bookId) &&
      q.side === p.side,
  );
  if (offers.some((q) => samePick(p, q))) return "";
  if (offers.some((q) => q.line === p.line)) return "Price changed · review";
  return offers.length
    ? "Line unavailable · review alternatives"
    : "Offer unavailable · check book";
}

// Resolve the exact live record on every render and again at activation.
function pickDestination(p) {
  if (p.bookId !== "fanduel" || legStatus(p)) return null;
  return liveBooks().find((q) => samePick(p, q))?.destination;
}
function reviewActions(info, p, index) {
  const destination = pickDestination(p);
  if (destination) {
    const link = node(
      "a",
      destination.kind === "selection"
        ? "FanDuel · one pick ↗"
        : "FanDuel · event only ↗",
      "pickLink",
    );
    link.href = destination.url;
    link.rel = "noopener noreferrer";
    link.target = "_blank";
    link.onclick = (e) => {
      if (pickDestination(p)?.url !== destination.url || legs[index] !== p) {
        e.preventDefault();
        renderLegs();
      }
    };
    info.append(link);
  }
  const exact = liveBooks().find((q) => samePick(p, q));
  if (exact && !legStatus(p)) {
    const chart = action(
      "View chart",
      () => openOfferChart(exact, chart, false),
      "jump legChart",
    );
    chart.setAttribute("aria-label", "View chart for " + p.name);
    chart.pick = p;
    info.append(chart);
  }
  const alternatives = liveBooks().filter(
    (q) => legMatch(p, q) && (!samePick(p, q) || legStatus(p)),
  );
  if (!alternatives.length) return;
  const edit = disclosure("Edit pick");
  edit.className = "editPick";
  const select = node("select", null, "search");
  select.setAttribute("aria-label", "New offer for " + p.name);
  select.add(new Option("Choose posted line", ""));
  for (const alternate of [false, true]) {
    const group = node("optgroup");
    group.label = alternate ? "Alternate lines" : "Main lines";
    alternatives.forEach((q, i) => {
      if (!!q.alternate === alternate)
        group.append(new Option(quoteLabel(q), String(i)));
    });
    if (group.children.length) select.append(group);
  }
  const preview = node("small", null, "muted");
  const apply = action(
    "Replace pick",
    () => {
      const q = alternatives[select.value];
      if (!q || !liveBooks().includes(q) || legs[index] !== p) {
        refreshBooks();
        return;
      }
      // A replacement has a different threshold or side. Do not carry over historical counts.
      legs[index] = bookedLeg(q);
      renderLegs();
      $("copyStatus").textContent = "Updated · " + quoteLabel(q);
    },
    "btn",
  );
  apply.disabled = true;
  select.onchange = () => {
    const q = alternatives[select.value];
    apply.disabled = !q;
    preview.textContent = q
      ? quoteLabel(q) + " · " + new Date(q.updatedAt).toLocaleTimeString()
      : "";
  };
  edit.append(select, preview, apply);
  info.append(edit);
}
