// Device-only preferences. Only public directory identifiers and selected legs are stored.
function readList(key, valid) {
  try {
    const data = JSON.parse(localStorage.getItem("prop-edge." + key) || "[]");
    return Array.isArray(data) ? data.filter(valid) : [];
  } catch {
    return [];
  }
}
function persist(key, entries) {
  try {
    localStorage.setItem("prop-edge." + key, JSON.stringify(entries));
  } catch {
    $("storageStatus").textContent =
      "Storage unavailable · changes last this session";
  }
}
function node(tag, text, cls) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
function action(text, fn, cls) {
  const b = node("button", text, cls);
  b.type = "button";
  b.onclick = fn;
  return b;
}
function validRef(item) {
  return (
    item &&
    ["NBA", "NFL"].includes(item.league) &&
    ["team", "player"].includes(item.kind) &&
    typeof item.name === "string" &&
    typeof item.id === "string"
  );
}
let favorites = readList("stars", validRef),
  recent = readList("recent", validRef);
function matchesRef(a, b) {
  return a.league === b.league && a.kind === b.kind && a.id === b.id;
}
function isFavorite(league, kind, id) {
  return favorites.some((item) => matchesRef(item, { league, kind, id }));
}
function bindStar(button, item) {
  const active = isFavorite(item.league, item.kind, item.id);
  button.hidden = false;
  button.textContent = active ? "★" : "☆";
  button.setAttribute("aria-label", "Favorite " + item.name);
  button.setAttribute("aria-pressed", String(active));
  button.onclick = () => {
    favorites = active
      ? favorites.filter((x) => !matchesRef(item, x))
      : [item, ...favorites];
    persist("stars", favorites);
    bindStar(button, item);
    drawBoard();
    if (item.kind === "team") renderBoard();
  };
}
function syncTeamStar(league, team) {
  if (!team) {
    $("starTeam").hidden = true;
    return;
  }
  bindStar($("starTeam"), { league, kind: "team", id: team, name: team });
}
// Two roster listings have no source ID. Keep their bookmarks distinct.
function listingId(p) {
  return p.id || JSON.stringify([p.name, p.last_recorded_team, p.position]);
}
function rememberPlayer(p, league) {
  const ref = { league, kind: "player", id: listingId(p), name: p.name };
  recent = [ref, ...recent.filter((x) => !matchesRef(x, ref))].filter(
    (x, i, list) =>
      list.slice(0, i).filter((y) => x.league === y.league).length < 6,
  );
  persist("recent", recent);
  bindStar($("starPlayer"), ref);
  drawBoard();
}
async function openRef(ref) {
  const league = ref.league;
  $("playerSearch").value = "";
  navigate("research");
  const pending = openDirectory(league),
    token = request;
  await pending;
  if (token !== request || directory?.league !== league) return;
  if (ref.kind === "team") {
    teamFilter.value = ref.id;
    if (teamFilter.value) {
      chooseTeam();
      return;
    }
  } else {
    const p = directory.index.players.find((p) => listingId(p) === ref.id);
    if (p) {
      $("playerSearch").value = p.name;
      drawDirectory();
      const link = [...results.children].find((b) => b.dataset.id === ref.id);
      if (link) {
        link.click();
        return;
      }
    }
  }
  $("nflStatus").textContent = "Listing unavailable · showing all players";
}
function drawBoard() {
  const board = $("myBoard");
  const pinned = favorites.filter((x) => x.league === sport);
  const history = recent.filter(
    (x) => x.league === sport && !isFavorite(sport, x.kind, x.id),
  );
  board.replaceChildren();
  board.hidden = !pinned.length && !history.length;
  if (board.hidden) return;
  const head = node("div", null, "trendsHead"),
    rail = node("div", null, "watchRail");
  head.append(node("h2", "My board"));
  if (recent.some((x) => x.league === sport))
    head.append(
      action(
        "Clear recent",
        () => {
          recent = recent.filter((x) => x.league !== sport);
          persist("recent", recent);
          drawBoard();
        },
        "jump",
      ),
    );
  for (const ref of [...pinned, ...history]) {
    const card = action("", () => openRef(ref), "watchCard");
    if (ref.kind === "player") decoratePlayer(card, ref.id, ref.name);
    const label = node("span");
    label.append(
      node(
        "small",
        isFavorite(sport, ref.kind, ref.id)
          ? ref.kind === "team"
            ? "★ Team"
            : "★ Favorite"
          : "Recent",
      ),
      node("strong", ref.name),
    );
    card.append(label);
    rail.append(card);
  }
  board.append(head, rail);
}

function allPlayers() {
  $("playerSearch").value = "";
  navigate("research");
  openDirectory(sport);
  research();
}
let slipTimer;
function setupExplorer(d, root, line, out, draw) {
  const controls = node("div", null, "exploreControls");
  const range = node("div", null, "ranges");
  const games = d.games.filter((g) => g.season_type === "REG");
  const cutoff = d.context?.fixtures?.[0]?.[0] || d.season + "-08-01";
  const season = games.filter((g) => g.date >= cutoff);
  const windows = [5, 10, 20]
    .filter((n) => n <= games.length)
    .map((n) => ["L" + n, games.slice(0, n)]);
  if (season.length) windows.push(["Season", season]);
  if (!windows.length) windows.push(["All", games]);
  function activate(button, sample) {
    line.sample = sample;
    line.windowLabel = button.textContent;
    for (const b of range.children)
      b.setAttribute("aria-pressed", String(b === button));
  }
  for (const [title, sample] of windows) {
    const b = action(title, () => {
      activate(b, sample);
      draw();
    });
    range.append(b);
  }
  activate(range.firstChild, windows[0][1]);
  const stepper = node("div", null, "lineStepper");
  function adjust(delta) {
    if (!Number.isFinite(line.valueAsNumber)) {
      line.focus();
      return;
    }
    line.value = String(Number((line.valueAsNumber + delta).toFixed(6)));
    draw();
  }
  const minus = action("−", () => adjust(-0.5)),
    plus = action("+", () => adjust(0.5));
  minus.setAttribute("aria-label", "Decrease line by 0.5");
  plus.setAttribute("aria-label", "Increase line by 0.5");
  line.placeholder = "Your line";
  line.oninput = draw;
  const reset = action("Use avg", () => {
    const values = line.sample.map(
      (g) => g.stats[root.querySelector("select").value],
    );
    if (values.length && values.every(Number.isFinite)) {
      line.value = average(values).toFixed(2);
      draw();
    }
  });
  reset.id = "useAverage";
  stepper.append(minus, line, plus, reset);
  controls.append(range, stepper);
  root.insertBefore(controls, out);
}
function drawExplorer(d, key, out, add, line) {
  const games = line.sample;
  const values = games.map((g) => g.stats[key]);
  const complete = values.length > 0 && values.every(Number.isFinite);
  $("useAverage").disabled = !complete;
  const threshold = line.valueAsNumber;
  const has = Number.isFinite(threshold);
  const caption = node("div", null, "sampleSummary");
  const n = games.length;
  const windowLabel = line.windowLabel;
  const windowName =
    windowLabel === "Season" ? d.season + " season" : windowLabel;
  caption.append(
    node("span", windowName + " · " + n + (n === 1 ? " game" : " games")),
    node(
      "strong",
      complete ? "Avg " + average(values).toFixed(2) : "Incomplete data",
    ),
  );
  out.append(caption);
  plotHistory(d, key, out, line, games);
  if (has && complete) {
    const actions = node("div", null, "pickButtons");
    const pushes = values.filter((v) => v === threshold).length;
    for (const side of ["Over", "Under"]) {
      const hits = values.filter((v) =>
        side === "Over" ? v > threshold : v < threshold,
      ).length;
      const title = "Add " + side + " " + line.value;
      const b = action(
        "",
        () => {
          const playerId = selectedProfile.league + "-" + d.id;
          const leg = {
            name: d.name + " · " + marketLabel(key) + " · " + windowName,
            side,
            line: threshold,
            mean: average(values),
            through: games[0].date,
            hits,
            n,
            pushes,
            playerId,
            market: key,
          };
          const prior = legs.findIndex(
            (x) => x.playerId === playerId && x.market === key,
          );
          if (prior >= 0) legs[prior] = leg;
          else legs.push(leg);
          renderLegs();
          $("toggleSlip").textContent =
            (prior >= 0 ? "Updated" : "Added") +
            " · Parlay (" +
            legs.length +
            ") ↑";
          slipTimer = setTimeout(() => {
            $("toggleSlip").textContent = "Parlay · " + legs.length + "  ↕";
          }, 1800);
        },
        side,
      );
      b.setAttribute("aria-label", title);
      b.append(
        node("strong", title),
        node(
          "span",
          hits + "/" + n + " · " + ((100 * hits) / n).toFixed(1) + "%",
        ),
      );
      actions.append(b);
    }
    out.append(
      actions,
      node(
        "small",
        "Historical · " +
          pushes +
          " push" +
          (pushes === 1 ? "" : "es") +
          " · one pick per player stat",
      ),
    );
  }
  if (has) hitTable(d, key, threshold, out);
  researchActions(d, key, out, add, line);
}

function validLeg(p) {
  return (
    p &&
    typeof p.name === "string" &&
    Number.isFinite(p.line) &&
    Number.isFinite(p.mean) &&
    (!p.side || ["Over", "Under"].includes(p.side)) &&
    (p.n === undefined ||
      ([p.n, p.hits, p.pushes].every(Number.isInteger) &&
        p.n > 0 &&
        p.hits >= 0 &&
        p.pushes >= 0 &&
        p.hits + p.pushes <= p.n))
  );
}
const outcomes = ["Pending", "Won", "Lost", "Push", "Void"];
let saved = readList(
  "saved",
  (s) =>
    s &&
    Array.isArray(s.picks) &&
    s.picks.length &&
    s.picks.every(validLeg) &&
    outcomes.includes(s.outcome),
);
legs = readList("draft", validLeg);
function collapseSlip() {
  $("miniSlip").hidden = true;
  $("toggleSlip").setAttribute("aria-expanded", "false");
}
$("toggleSlip").onclick = () => {
  const panel = $("miniSlip");
  panel.hidden = !panel.hidden;
  $("toggleSlip").setAttribute("aria-expanded", String(!panel.hidden));
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") collapseSlip();
});
document.addEventListener("click", (event) => {
  if (
    !$("floatingSlip").contains(event.target) &&
    !event.target.closest(".remove")
  )
    collapseSlip();
});
function fillLegs(target, picks, editable) {
  target.replaceChildren();
  if (!picks.length) {
    if (target.id === "legs") {
      const empty = node("div", null, "emptyParlay");
      empty.append(
        node("h3", "Build your first pick"),
        node("p", "Choose a player, open Props and set a line.", "muted"),
        action("Find a player", allPlayers, "btn"),
      );
      target.append(empty);
    }
    return;
  }
  const ids = picks.map((x) => x.playerId).filter(Boolean);
  if (new Set(ids).size < ids.length)
    target.append(
      node("small", "Same player · outcomes may be related", "accent"),
    );
  picks.forEach((p, i) => {
    const row = node("div", null, "leg"),
      info = node("div", null, "leginfo");
    info.append(
      node("strong", p.name),
      node(
        "div",
        (p.side || "Over") + " " + p.line + " · Avg " + p.mean.toFixed(2),
      ),
    );
    if (p.n)
      info.append(
        node(
          "small",
          p.hits +
            "/" +
            p.n +
            " historical · " +
            p.pushes +
            " push" +
            (p.pushes === 1 ? "" : "es") +
            (p.through ? " · through " + p.through : ""),
          "accent",
        ),
      );
    row.append(info);
    if (editable) {
      const remove = action(
        "×",
        () => {
          legs.splice(i, 1);
          renderLegs();
        },
        "remove",
      );
      remove.setAttribute("aria-label", "Remove " + p.name);
      if (target.id === "legs") remove.dataset.remove = i;
      row.append(remove);
    }
    target.append(row);
  });
}
function renderLegs() {
  clearTimeout(slipTimer);
  $("legCount").textContent =
    legs.length + (legs.length === 1 ? " LEG" : " LEGS");
  $("slipSize").textContent = legs.length;
  $("floatingSlip").hidden = !legs.length;
  $("clearSlip").hidden = $("selectionHead").hidden = !legs.length;
  $("savedSlips").hidden = !legs.length && !saved.length;
  $("saveSlip").hidden = $("saveSlip").disabled = !legs.length;
  if (!legs.length) collapseSlip();
  $("toggleSlip").textContent = "Parlay · " + legs.length + "  ↕";
  fillLegs($("legs"), legs, true);
  fillLegs($("miniLegs"), legs, true);
  persist("draft", legs);
}
function renderSaved() {
  $("savedSlips").hidden = !legs.length && !saved.length;
  const list = $("savedList");
  list.replaceChildren();
  saved.forEach((s, i) => {
    const body = node("div");
    fillLegs(body, s.picks, false);
    const status = node("select", null, "search");
    status.setAttribute("aria-label", "Manual parlay result");
    for (const value of outcomes) status.add(new Option(value, value));
    status.value = s.outcome;
    const details = disclosure(
      s.picks[0].name +
        " · " +
        s.picks.length +
        (s.picks.length === 1 ? " pick · " : " picks · ") +
        s.outcome,
      body,
      status,
    );
    status.onchange = () => {
      s.outcome = status.value;
      persist("saved", saved);
      details.firstChild.textContent =
        s.picks[0].name +
        " · " +
        s.picks.length +
        (s.picks.length === 1 ? " pick · " : " picks · ") +
        s.outcome;
    };
    const load = action(
      "Load picks",
      () => {
        if (legs.length && !confirm("Replace current picks?")) return;
        legs = s.picks.slice();
        renderLegs();
        switchTab("parlay");
      },
      "btn secondary",
    );
    const del = action(
      "Delete",
      () => {
        if (!confirm("Delete this saved parlay?")) return;
        saved.splice(i, 1);
        persist("saved", saved);
        renderSaved();
      },
      "btn ghost",
    );
    details.append(load, del);
    list.append(details);
  });
}
$("saveSlip").onclick = () => {
  if (!legs.length) return;
  saved.unshift({ picks: legs.slice(), outcome: "Pending" });
  persist("saved", saved);
  renderSaved();
  $("saveSlip").disabled = true;
};
renderLegs();
renderSaved();
updatePulse();
renderBoard();
