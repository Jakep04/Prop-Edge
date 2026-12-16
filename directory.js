const teamNames = {
  NE: "Patriots",
  SF: "49ers",
  ARI: "Cardinals",
  ATL: "Falcons",
  BAL: "Ravens",
  BUF: "Bills",
  CHI: "Bears",
  CLE: "Browns",
  DAL: "Cowboys",
  GB: "Packers",
  MIA: "Dolphins",
  NO: "Saints",
  NYJ: "Jets",
  TB: "Buccaneers",
  WAS: "Commanders",
  DEN: "Broncos",
  DET: "Lions",
  CAR: "Panthers",
  CIN: "Bengals",
  IND: "Colts",
  JAX: "Jaguars",
  LV: "Raiders",
  MIN: "Vikings",
  PHI: "Eagles",
  PIT: "Steelers",
  SEA: "Seahawks",
  NYG: "Giants",
  HOU: "Texans",
  KC: "Chiefs",
  LA: "Rams",
  LAC: "Chargers",
  TEN: "Titans",
};

let browseAll = false;
let directory,
  request = 0,
  limit = 60;
const results = $("nflResults"),
  teamFilter = $("historyTeam");
const normalize = (s) =>
  s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
async function localJSON(path) {
  const r = await fetch("./data/" + path + ".json", {
    cache: "no-cache",
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw Error();
  return r.json();
}

async function openDirectory(league) {
  $("lineLab").hidden = league !== "NFL";
  loadBooks();
  const token = ++request;
  directory = null;
  browseAll = false;
  $("teamBrowse").hidden = true;
  $("directoryTools").hidden = false;
  group = "all";
  unit = "All";
  positionFilter.value = "";
  $("rosterControls").hidden =
    $("noPlayers").hidden =
    $("resetRoster").hidden =
      true;
  $("playerTitle").textContent = "Players";
  $("teamBack").hidden = true;
  $("starTeam").hidden = true;
  $("recentOnly").checked = false;
  $("recentFilter").hidden = true;
  $("morePlayers").hidden = true;
  results.replaceChildren();
  teamFilter.replaceChildren(new Option("All teams", ""));
  $("nflStatus").textContent = "Loading " + league + "…";
  try {
    const nba = league === "NBA";
    const index = await localJSON(nba ? "nba/index" : "nfl/profiles/index");
    if (
      !index.players.every(
        (p) =>
          (nba ? /^\d+$/ : /^\d{2}-\d+$/).test(p.id) &&
          typeof p.name === "string",
      )
    )
      throw Error();
    let source = nba
      ? "Through " + index.asof + " · last listed team"
      : "Recorded games only";
    if (!nba) {
      try {
        const roster = await localJSON("nfl/roster");
        if (roster.retrieved_at !== index.retrieved_at) throw Error();
        index.week = roster.week;
        index.depthDate = roster.depthDate;
        const byId = new Map(index.players.map((p) => [p.id, p]));
        for (const p of roster.players) {
          if (p.id && byId.has(p.id)) Object.assign(byId.get(p.id), p);
          else index.players.push({ ...p, records: 0 });
        }
        source = "NFL " + index.season + " · last listed team";
      } catch {
        source += " · roster unavailable";
      }
    }
    if (token !== request) return;
    directory = { league, index, source };
    if (nba) {
      const dates = new Map();
      for (const p of index.players) {
        const team = p.last_recorded_team;
        if (!dates.has(team) || dates.get(team) < p.last_date)
          dates.set(team, p.last_date);
      }
      for (const p of index.players)
        p.confirmed = p.last_date === dates.get(p.last_recorded_team);
    }
    $("recentFilter").hidden = !nba && !index.week;
    $("recentLabel").textContent = nba
      ? "Latest listing (incl. DNP)"
      : "Active · week " + index.week;

    for (const team of [
      ...new Set(index.players.map((p) => p.last_recorded_team)),
    ].sort())
      teamFilter.add(
        new Option(
          teamNames[team] ? team + " · " + teamNames[team] : team,
          team,
        ),
      );
    index.players.sort((a, b) => a.name.localeCompare(b.name));
    drawDirectory();
  } catch {
    if (token === request)
      $("nflStatus").textContent = "Directory unavailable. Try again.";
  }
}

const positionFilter = $("positionFilter"),
  sortBy = $("rosterSort");
let group = "all",
  unit = "All",
  lastPlayer;
function roles(p) {
  return p.depth || [];
}
const firstTeam = (p) => p.started || roles(p).some((r) => r[2] === 1);
const unitFor = (p) =>
  ["QB", "RB", "WR", "TE", "OL"].includes(p.position)
    ? "Offense"
    : ["LB", "DL", "DB"].includes(p.position)
      ? "Defense"
      : "Special";
function inGroup(p) {
  return group === "all" || (group === "first" ? firstTeam(p) : p.confirmed);
}
function inUnit(p) {
  if (unit === "All") return true;
  if (group === "first")
    return roles(p).some((r) => r[0] === unit && r[2] === 1);
  return unitFor(p) === unit || roles(p).some((r) => r[0] === unit);
}
function primary(p) {
  if (group === "first" && unit === "All")
    return roles(p).find((r) => r[2] === 1);
  return roles(p)
    .filter((r) => (unit === "All" ? r[0] === unitFor(p) : r[0] === unit))
    .sort((a, b) => a[2] - b[2])[0];
}
function makeTabs(id, items, current, onchange) {
  const box = $(id);
  box.replaceChildren();
  for (const [key, title] of items) {
    const btn = document.createElement("button");
    btn.textContent = title;
    btn.setAttribute("aria-pressed", String(key === current));
    btn.onclick = () => {
      onchange(key);
      drawDirectory();
    };
    box.append(btn);
  }
  box.hidden = items.length < 2;
}
function rosterOptions(players, nba) {
  const team = teamFilter.value;
  $("rosterControls").hidden = !team;
  $("recentFilter").hidden = !!team || (!nba && !directory.index.week);
  $("playerTitle").textContent = team ? teamNames[team] || team : "Players";
  $("teamBack").hidden = !team;
  $("playerSearch").placeholder = team ? "Search team" : "Find a player";
  $("manualTools").hidden = !!team;
  if (!team) return;
  const tabs = [];
  if (players.some(firstTeam))
    tabs.push(["first", nba ? "Starters" : "First team"]);
  if (players.some((p) => p.confirmed))
    tabs.push(["active", nba ? "Last game" : "Active"]);
  tabs.push(["all", "All listings"]);
  makeTabs("roleTabs", tabs, group, (key) => {
    group = key;
    unit = key === "first" && !nba ? "Offense" : "All";
    positionFilter.value = "";
  });
  const units = nba
    ? []
    : ["All", "Offense", "Defense", "Special"].map((x) => [x, x]);
  makeTabs("unitTabs", units, unit, (x) => {
    unit = x;
    positionFilter.value = "";
  });
  const positions = [
    ...new Set(
      players
        .filter((p) => inGroup(p) && inUnit(p))
        .flatMap((p) => p.position?.split(" / ") || []),
    ),
  ].sort();
  const existing = positionFilter.value;
  positionFilter.replaceChildren(new Option("All positions", ""));
  for (const pos of positions)
    positionFilter.add(new Option(pos[0].toUpperCase() + pos.slice(1), pos));
  if (positions.includes(existing)) positionFilter.value = existing;
}
function chooseTeam() {
  browseAll = false;
  const team = teamFilter.value;
  const squad =
    directory?.index.players.filter((p) => p.last_recorded_team === team) || [];
  const first = squad.some(firstTeam);
  group = !team
    ? "all"
    : first
      ? "first"
      : squad.some((p) => p.confirmed)
        ? "active"
        : "all";
  unit =
    first &&
    directory.league === "NFL" &&
    squad.some((p) => roles(p).some((r) => r[0] === "Offense" && r[2] === 1))
      ? "Offense"
      : "All";
  sortBy.value = "depth";
  positionFilter.value = "";
  $("recentOnly").checked = false;
  $("playerSearch").value = "";
  research();
  drawDirectory();
}
$("browsePlayers").onclick = () => {
  browseAll = true;
  drawDirectory();
};
function displayTeams(league) {
  const grid = $("teamGrid");
  grid.replaceChildren();
  const teams = [...teamFilter.options].map((o) => o.value).filter(Boolean);
  const star = (t) => isFavorite(league, "team", t);
  teams.sort(
    (a, b) =>
      Number(star(b)) - Number(star(a)) ||
      (teamNames[a] || a).localeCompare(teamNames[b] || b),
  );
  for (const t of teams) {
    const button = action("", () => {
      teamFilter.value = t;
      chooseTeam();
      window.scrollTo(0, 0);
    });
    button.append(
      node("strong", teamNames[t] || t),
      node("span", star(t) ? "★" : "›"),
    );
    grid.append(button);
  }
}
function resetRoster() {
  browseAll = false;
  group = "all";
  unit = "All";
  sortBy.value = "depth";
  positionFilter.value = "";
  $("recentOnly").checked = false;
  $("playerSearch").value = "";
  research();
  drawDirectory();
}
$("teamBack").onclick = () => {
  teamFilter.value = "";
  chooseTeam();
};
$("resetRoster").onclick = chooseTeam;
$("widen").onclick = resetRoster;
positionFilter.onchange = sortBy.onchange = () => drawDirectory();
function rankOrder(p) {
  const order = [
    "QB",
    "RB",
    "WR",
    "TE",
    "OL",
    "DL",
    "LB",
    "DB",
    "K",
    "P",
    "LS",
    "guard",
    "forward",
    "center",
  ];
  const i = order.indexOf(p.position?.split(" / ")[0]);
  return (i < 0 ? 99 : i) * 100 + (primary(p)?.[2] || 99);
}
function jersey(p) {
  return /^\d+$/.test(p.bio?.[3]) ? Number(p.bio[3]) : Infinity;
}
function drawDirectory(more = false) {
  if (!directory) return;
  const { league, index, source } = directory;
  const team = teamFilter.value,
    nba = league === "NBA";
  const players = index.players.filter(
    (p) => !team || p.last_recorded_team === team,
  );
  rosterOptions(players, nba);
  syncTeamStar(league, team);
  const q = normalize($("playerSearch").value.trim());
  const showTeams =
    !team &&
    !q &&
    !browseAll &&
    !$("recentOnly").checked &&
    teamFilter.options.length > 2;
  $("teamBrowse").hidden = !showTeams;
  $("directoryTools").hidden = showTeams;
  $("resetRoster").hidden = showTeams;
  $("manualTools").hidden = !!team;
  if (showTeams) {
    results.replaceChildren();
    $("noPlayers").hidden = $("morePlayers").hidden = true;
    displayTeams(league);
    return;
  }
  const matches = players.filter(
    (p) =>
      (team
        ? inGroup(p) &&
          inUnit(p) &&
          (!positionFilter.value ||
            p.position?.split(" / ").includes(positionFilter.value))
        : !$("recentOnly").checked || p.confirmed) &&
      normalize(
        [
          p.name,
          p.last_recorded_team,
          teamNames[p.last_recorded_team],
          p.position,
          p.status,
          league,
          p.started,
          primary(p)?.[1],
        ].join(" "),
      ).includes(q),
  );
  if (team && sortBy.value !== "name")
    matches.sort((a, b) =>
      sortBy.value === "number"
        ? jersey(a) - jersey(b)
        : rankOrder(a) - rankOrder(b),
    );
  const start = more ? limit : 0;
  limit = start + 60;
  if (!more) results.replaceChildren();
  results.classList.toggle("teamRows", !!team);
  $("morePlayers").hidden = matches.length <= limit;
  $("resetRoster").hidden = !(
    team ||
    q ||
    browseAll ||
    $("recentOnly").checked
  );
  $("noPlayers").hidden = !!matches.length;
  let context = source;
  if (team) {
    if (nba)
      context =
        group === "all"
          ? "Last listed team"
          : (group === "first" ? "Started" : "Listed") +
            " · " +
            players.find((p) => p.confirmed)?.last_date;
    else
      context =
        group === "first"
          ? "Depth chart · " + index.depthDate
          : group === "active"
            ? "Week " + index.week
            : "Last listed team";
  }
  $("nflStatus").textContent =
    matches.length +
    (matches.length === 1 ? " match" : " matches") +
    " · " +
    context;
  $("morePlayers").textContent =
    "Show more (" +
    Math.min(limit, matches.length) +
    "/" +
    matches.length +
    ")";
  for (const p of matches.slice(start, limit)) {
    const b = document.createElement("button");
    b.className = "playerLink";
    const details = [
      p.position,
      p.status && (p.status === "ACT" ? "Active" : p.status) + " · W" + p.week,
      p.last_date,
    ]
      .filter(Boolean)
      .join(" · ");
    b.dataset.id = listingId(p);
    b.dataset.mark = p.name
      .split(" ")
      .map((x) => x[0])
      .slice(0, 2)
      .join("");
    const label = document.createElement("span"),
      name = document.createElement("strong"),
      meta = document.createElement("small");
    name.textContent = p.name;
    const role = primary(p);
    const pos = p.started || role?.[1] || p.position || "";
    const status = {
      DEV: "Practice",
      RES: "Reserve",
      CUT: "Released",
      RET: "Retired",
      TRD: "Traded",
      INA: "Inactive",
    };
    meta.textContent = team
      ? Number.isFinite(jersey(p))
        ? "#" + p.bio[3]
        : ""
      : [p.last_recorded_team, p.position].filter(Boolean).join(" · ");
    label.append(name, meta);
    b.append(label);
    if (team) {
      const flag = document.createElement("span");
      flag.className = "rosterRole";
      const badge = document.createElement("strong");
      badge.textContent = pos;
      const note = document.createElement("small");
      note.textContent = nba
        ? p.started
          ? "Starter"
          : p.records === 0
            ? "Listing only"
            : ""
        : role
          ? "Depth " + role[2]
          : p.confirmed
            ? "Active"
            : status[p.status] || p.status || "";
      flag.append(badge);
      if (group !== "first") flag.append(note);
      b.append(flag);
    }
    decoratePlayer(b, p.id, p.name);
    b.onclick = async () => {
      const token = ++request;
      const origin = b.chartOrigin;
      delete b.chartOrigin;
      b.disabled = true;
      try {
        let d = {
          id: p.id,
          name: p.name,
          season: index.season,
          games: [],
          retrieved_at: index.retrieved_at,
        };
        if (league === "NBA") {
          const logs = await localJSON("nba/" + p.id);
          if (logs.length !== p.records) throw Error();
          d.games = logs.map(
            ([date, team, opponent, venue_side, ...values]) => {
              const stats = Object.fromEntries(
                index.keys.map((k, i) => [k, values[i]]),
              );
              const {
                points,
                rebounds,
                assists,
                field_goal_attempts: fga,
                free_throw_attempts: fta,
              } = stats;
              const sum = (...parts) =>
                parts.every(Number.isFinite)
                  ? parts.reduce((a, b) => a + b, 0)
                  : null;
              stats.points_rebounds_assists = sum(points, rebounds, assists);
              stats.points_assists = sum(points, assists);
              stats.points_rebounds = sum(points, rebounds);
              stats.steals_blocks = sum(stats.steals, stats.blocks);
              if (
                fga > 0 &&
                [fga, stats.field_goals, stats.threes].every(Number.isFinite)
              )
                stats.effective_fg_pct =
                  (100 * (stats.field_goals + 0.5 * stats.threes)) / fga;
              if ((fga || fta) && [points, fga, fta].every(Number.isFinite))
                stats.true_shooting_pct =
                  (100 * points) / (2 * (fga + 0.44 * fta));
              return {
                date,
                team,
                opponent,
                venue_side,
                season_type: "REG",
                stats,
              };
            },
          );
          d.credit =
            "NBA · Eoin A. Moore / Kaggle · CC0 · regular-season records through " +
            index.asof;
          d.context = index;
          d.regular_season_summaries = summarize(d.games);
        } else if (p.records !== 0) {
          d = await localJSON("nfl/profiles/" + p.id);
          if (
            d.id !== p.id ||
            d.season !== index.season ||
            d.retrieved_at !== index.retrieved_at
          )
            throw Error();
          await expandNFL(d);
        } else if (p.previous) {
          await expandNFL(d);
          if (!d.games.length) throw Error();
          d.period = String(index.season - 1);
        }
        d.lastTeam = p.last_recorded_team;
        d.selectedGame = origin?.game;
        d.selectedEvent = origin?.quote?.event;
        {
          const events = bookEvents(await loadBooks());
          const event = events.find(
            (e) =>
              (e.league || "NFL") === league &&
              (!origin?.quote || origin.quote.event === e.id) &&
              (!origin?.game || matchGame(e, origin.game)) &&
              e.offers.some((q) => q.player === p.id && q.team === d.lastTeam),
          );
          d.propEvent = event;
        }
        d.priorOnly = !d.games.some((g) => g.date >= index.season + "-08-01");
        if (token !== request) return;
        lastPlayer = origin || { button: b, scroll: window.scrollY };
        showProfile({
          name: p.name,
          team: teamNames[p.last_recorded_team] || p.last_recorded_team,
          position: details,
          league,
          market:
            league === "NBA"
              ? "points"
              : {
                  QB: "passing_yards",
                  RB: "rushing_yards",
                  WR: "receiving_yards",
                  TE: "receiving_yards",
                }[p.position] || "def_tackles_solo",
          nflData: d,
        });
        $("profileBack").textContent =
          "← " + (teamNames[team] || team || "Players");
        emptyListing(p, league, d);
        if (origin?.game) $("profileBack").textContent = "← Parlay";
        if (origin?.quote) {
          $("profileBack").textContent =
            origin.page === "parlay" ? "← Parlay" : "← Compare lines";
          const q = origin.quote;
          const match = currentOffers(d).find((candidate) =>
            samePick(origin.pick, candidate),
          );
          const row = [
            ...document.querySelectorAll("#profile .marketRow"),
          ].find((r) => r.dataset.market === q.market);
          if (row && match) {
            row.referenceOffer = match;
            row.click();
            if (origin.page === "parlay") {
              const back = action(
                "← Back to parlay",
                () => $("profileBack").click(),
                "jump returnToBuilder",
              );
              document.querySelector(".marketDetail")?.prepend(back);
            }
            const books = document.querySelector(".marketDetail details");
            if (origin.compare && books?.querySelector("select"))
              books.open = true;
          } else {
            const warning = node(
              "p",
              match
                ? "No recorded history for this pick."
                : "Selected offer changed or expired. Return to choose another.",
              "accent",
            );
            warning.setAttribute("role", "status");
            $("profileBody").prepend(warning);
          }
        }
        rememberPlayer(p, league);
      } catch {
        if (token === request) meta.textContent = "Unavailable · tap to retry";
      } finally {
        b.disabled = false;
      }
    };
    results.append(b);
  }
}
$("morePlayers").onclick = () => drawDirectory(true);
$("recentOnly").onchange = () => drawDirectory();
teamFilter.onchange = chooseTeam;
$("playerSearch").addEventListener("input", () => {
  if (
    teamFilter.value &&
    $("playerSearch").value.trim() &&
    !positionFilter.value &&
    group === "first"
  ) {
    group = "all";
    unit = "All";
  }
  drawDirectory();
});
$("profileBack").onclick = () => {
  if (lastPlayer?.quote || lastPlayer?.game) {
    const origin = lastPlayer;
    lastPlayer = null;
    switchTab(origin.page);
    if (origin.page === "parlay") $("builderLab").open = origin.builderOpen;
    const target = origin.button.isConnected
      ? origin.button
      : [...$(origin.page).querySelectorAll(".legChart,.bookChart")].find(
          (b) =>
            b.pick
              ? b.pick === origin.button.pick
              : origin.pick && b.offer && samePick(origin.pick, b.offer),
        );
    if (target) {
      window.scrollBy(0, target.getBoundingClientRect().top - origin.top);
      target.focus({ preventScroll: true });
    } else window.scrollTo(0, origin.scroll);
    return;
  }
  switchTab("research");
  if (lastPlayer?.button.isConnected) {
    window.scrollTo(0, lastPlayer.scroll);
    lastPlayer.button.focus({ preventScroll: true });
  }
};
const navigate = switchTab;
switchTab = function (t) {
  const returning = $("profile").classList.contains("active");
  navigate(t);
  collapseSlip();
  if (
    t === "research" &&
    !returning &&
    (!directory || directory.league !== sport) &&
    ["NFL", "NBA"].includes(sport)
  )
    openDirectory(sport);
  if (t !== "research") request++;
};

const gameDays = {};
async function renderBoard() {
  const league = sport,
    board = $("seasonBoard");
  board.hidden = !["NBA", "NFL"].includes(league);
  if (board.hidden) return;
  $("gamePreview").replaceChildren();
  board.textContent = "Loading schedule…";
  try {
    const games = await localJSON(league.toLowerCase() + "/board");
    if (league !== sport) return;
    slates.set(league, games);
    drawSchedule();
    const dates = [...new Set(games.map((g) => g[0]))];
    const days = document.createElement("select");
    days.className = "search";
    days.setAttribute("aria-label", "Game date");
    for (const day of dates) days.add(new Option(day, day));
    const today = new Date().toLocaleDateString("sv-SE", {
      timeZone: "America/New_York",
    });
    days.value = dates.includes(gameDays[league])
      ? gameDays[league]
      : dates.find((d) => d >= today) || dates.at(-1);
    const controls = node("div", null, "dayControl");
    const prev = action("‹", () => {
      days.selectedIndex--;
      days.onchange();
    });
    const next = action("›", () => {
      days.selectedIndex++;
      days.onchange();
    });
    prev.setAttribute("aria-label", "Previous game day");
    next.setAttribute("aria-label", "Next game day");
    controls.append(prev, days, next);
    const list = document.createElement("div");
    list.className = "grid";
    const upcoming = games.filter(
      ([date, , , a, h]) => date >= today && a === null && h === null,
    );
    const preview = $("gamePreview");
    for (const [date, away, home] of upcoming.slice(0, 4)) {
      const tile = action(
        "",
        () => {
          switchTab("games");
          days.value = date;
          days.onchange();
        },
        "previewGame",
      );
      tile.append(
        node("small", date),
        node(
          "strong",
          (teamNames[away] || away) + " @ " + (teamNames[home] || home),
        ),
      );
      preview.append(tile);
    }
    if (!upcoming.length) preview.textContent = "No upcoming games listed.";
    days.onchange = () => {
      gameDays[league] = days.value;
      list.replaceChildren();
      prev.disabled = days.selectedIndex <= 0;
      next.disabled = days.selectedIndex >= dates.length - 1;

      for (const [date, away, home, a, h] of games) {
        if (date !== days.value) continue;
        const row = document.createElement("article");
        row.className = "prop";
        if ([away, home].some((team) => isFavorite(league, "team", team))) {
          row.classList.add("pinnedGame");
          row.style.order = "-1";
        }
        const state = document.createElement("div");
        state.className = "matchState";
        const final = a !== null && h !== null;
        state.textContent = final
          ? "Final"
          : date < today
            ? "Score unavailable"
            : "Scheduled";
        row.append(state);
        for (const team of [away, home]) {
          const b = document.createElement("button");
          b.className = "playerLink";
          b.setAttribute("aria-label", team + " players");
          const mark = document.createElement("i");
          mark.textContent = team.slice(0, 3).toUpperCase();
          mark.style.setProperty(
            "--hue",
            [...team].reduce((h, x) => h * 7 + x.charCodeAt(0), 0) % 360,
          );
          const result = document.createElement("strong");
          result.textContent =
            (team === home ? h : a) ?? (team === home ? "HOME" : "AWAY");
          b.append(mark, teamNames[team] || team, result, "›");
          b.onclick = async () => {
            $("playerSearch").value = "";
            navigate("research");
            await openDirectory(league);
            if (directory?.league === league) {
              teamFilter.value = team;
              chooseTeam();
            }
          };
          row.append(b);
        }
        if (!final && date >= today)
          row.append(
            action(
              "Props & research ›",
              () => {
                switchTab("parlay");
                selectMatch({ league, date, away, home });
              },
              "jump",
            ),
          );
        list.append(row);
      }
    };
    const source = document.createElement("small");
    source.textContent =
      "Regular season · " +
      (league === "NBA" ? "Eoin A Moore / Kaggle" : "nflverse") +
      " · historical scores";
    board.replaceChildren(controls, list, source);
    days.onchange();
  } catch {
    if (league === sport) {
      slates.set(league, []);
      drawSchedule();
    }
    if (league === sport)
      board.textContent = $("gamePreview").textContent =
        "Schedule unavailable.";
  }
}
document
  .querySelectorAll(".tab")
  .forEach((b) => b.addEventListener("click", renderBoard));

function setPage(page) {
  if (page === "games") updateGameTracker();
  if (page === "parlay" || page === "profile") checkLineRevision();
  if (page === "parlay") {
    drawSchedule();
    if ($("builderLab").dataset.league !== sport) {
      $("builderLab").dataset.league = sport;
      drawBooks($("builderLab"), liveBooks());
    }
    loadBooks();
    $("builderLab").open = true;
  }
  const active = page === "profile" ? "research" : page;
  for (const button of document.querySelectorAll("[data-page]")) {
    if (button.dataset.page === active)
      button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  if (page !== "games") {
    $("snapshots").open = false;
    $("providerKey").value = "";
  }
  if (page !== "profile") $("profileBack").textContent = "← Players";
  if (page !== "research") $("manualTools").open = false;
  const titles = {
    home: "Home",
    research: "Players",
    profile: selectedProfile?.name,
    games: "Games",
    projections: "Projection lab",
    parlay: "Parlay",
  };
  document.title = titles[page] + " · PROP EDGE";
}
document
  .querySelectorAll("[data-page]")
  .forEach((button) => (button.onclick = () => switchTab(button.dataset.page)));
setPage("home");
