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
  const token = ++request;
  directory = null;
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
      teamFilter.add(new Option(team, team));
    index.players.sort((a, b) => a.name.localeCompare(b.name));
    drawDirectory();
  } catch {
    if (token === request)
      $("nflStatus").textContent = "Directory unavailable. Try again.";
  }
}

function drawDirectory(more = false) {
  if (!directory) return;
  const { league, index, source } = directory;
  syncTeamStar(league, teamFilter.value);
  const q = normalize($("playerSearch").value.trim());
  const matches = index.players.filter(
    (p) =>
      (!$("recentOnly").checked || p.confirmed) &&
      (!teamFilter.value || p.last_recorded_team === teamFilter.value) &&
      normalize(
        [p.name, p.last_recorded_team, p.position, p.status, league].join(" "),
      ).includes(q),
  );
  const start = more ? limit : 0;
  limit = start + 60;
  if (!more) results.replaceChildren();
  $("morePlayers").hidden = matches.length <= limit;
  $("nflStatus").textContent =
    matches.length +
    (matches.length === 1 ? " match" : " matches") +
    " · " +
    source;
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
      p.status && p.status + " W" + p.week,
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
    meta.textContent = [
      p.last_recorded_team,
      p.position,
      p.records === 0 ? (p.previous ? "Prior season" : "Listing only") : "",
    ]
      .filter(Boolean)
      .join(" · ");
    label.append(name, meta);
    b.append(label);
    decoratePlayer(b, p.id, p.name);
    b.onclick = async () => {
      const token = ++request;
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
        d.priorOnly = !d.games.some((g) => g.date >= index.season + "-08-01");
        if (token !== request) return;
        showProfile({
          name: p.name,
          team: p.last_recorded_team,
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
        attachBio(p, league, d);
        rememberPlayer(p, league);
        decoratePlayer($("profileHero"), p.id, p.name);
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
teamFilter.onchange = () => drawDirectory();
$("playerSearch").addEventListener("input", () => drawDirectory());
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

async function renderBoard() {
  const league = sport,
    board = $("seasonBoard");
  board.hidden = !["NBA", "NFL"].includes(league);
  if (board.hidden) return;
  board.textContent = "Loading schedule…";
  try {
    const games = await localJSON(league.toLowerCase() + "/board");
    if (league !== sport) return;
    const dates = [...new Set(games.map((g) => g[0]))];
    const days = document.createElement("select");
    days.className = "search";
    days.setAttribute("aria-label", "Game date");
    for (const day of dates) days.add(new Option(day, day));
    const today = new Date().toLocaleDateString("sv-SE", {
      timeZone: "America/New_York",
    });
    days.value = dates.find((d) => d >= today) || dates.at(-1);
    const list = document.createElement("div");
    list.className = "grid";
    days.onchange = () => {
      list.replaceChildren();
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
        state.textContent = a === null || h === null ? "Scheduled" : "Final";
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
          const names = {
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
          b.append(mark, names[team] || team, result, "›");
          b.onclick = async () => {
            $("playerSearch").value = "";
            navigate("research");
            await openDirectory(league);
            if (directory?.league === league) {
              teamFilter.value = team;
              drawDirectory();
            }
          };
          row.append(b);
        }
        list.append(row);
      }
    };
    const source = document.createElement("small");
    source.textContent =
      "Regular season · " +
      (league === "NBA" ? "Eoin A Moore / Kaggle" : "nflverse") +
      " · historical scores";
    board.replaceChildren(days, list, source);
    days.onchange();
  } catch {
    if (league === sport) board.textContent = "Schedule unavailable.";
  }
}
document
  .querySelectorAll(".tab")
  .forEach((b) => b.addEventListener("click", renderBoard));
