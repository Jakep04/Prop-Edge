const average = (a) => a.reduce((s, x) => s + x, 0) / a.length;

// Newest first. The target itself and newer observations never enter its forecast.
function backtest(values) {
  const errors = [],
    naive = [];
  for (let i = 0; i + 5 < values.length; i++) {
    const sample = values.slice(i, i + 6);
    if (!sample.every(Number.isFinite)) continue;
    errors.push(Math.abs(sample[0] - average(sample.slice(1))));
    naive.push(Math.abs(sample[0] - sample[1]));
  }
  if (errors.length < 10 || !values.slice(0, 5).every(Number.isFinite))
    return null;
  return {
    count: errors.length,
    mae: average(errors),
    benchmark: average(naive),
    estimate: average(values.slice(0, 5)),
  };
}

function summarize(games) {
  const summaries = {};
  for (const key of new Set(games.flatMap((g) => Object.keys(g.stats)))) {
    const windows = {};
    for (const n of new Set([5, 10, 20, games.length])) {
      if (!n || n > games.length) continue;
      const a = games.slice(0, n).map((g) => g.stats[key]);
      if (!a.every(Number.isFinite)) continue;
      a.sort((x, y) => x - y);
      const mean = average(a);
      windows[n] = {
        mean,
        median: (a[Math.floor((n - 1) / 2)] + a[Math.floor(n / 2)]) / 2,
        sd: Math.sqrt(average(a.map((x) => (x - mean) ** 2))),
        min: a[0],
        max: a[n - 1],
      };
    }
    summaries[key] = windows;
  }
  return summaries;
}

let supplement;
async function expandNFL(d) {
  try {
    supplement ??= fetch("./data/nfl/context.json", {
      cache: "no-cache",
      signal: AbortSignal.timeout(12000),
    }).then((r) => r.json());
    const c = await supplement;
    if (c.retrieved_at !== d.retrieved_at) throw Error();
    const extra = (c.history[d.id] || []).map(
      ([date, team, opponent, venue_side, ...values]) => ({
        date,
        team,
        opponent,
        venue_side,
        season_type: "REG",
        stats: Object.fromEntries(c.markets.map((k, i) => [k, values[i]])),
      }),
    );
    for (const g of d.games) {
      const red = c.red[d.id]?.[g.date];
      if (red)
        ["red_zone_carries", "red_zone_targets"].forEach((k, i) => {
          if (Number.isFinite(red[i])) g.stats[k] = red[i];
        });
    }
    d.context = c;
    d.games.push(...extra.sort((a, b) => b.date.localeCompare(a.date)));
    d.regular_season_summaries = summarize(
      d.games.filter((g) => g.season_type === "REG"),
    );
    if (extra.length) d.period = d.season - 1 + "–" + d.season;
  } catch {
    supplement = null;
  }
  return d;
}

function disclosure(title, ...nodes) {
  const el = document.createElement("details"),
    label = document.createElement("summary");
  el.className = "moreStats";
  label.textContent = title;
  el.append(label, ...nodes);
  return el;
}
function statTable(title, headers, rows) {
  const table = document.createElement("table");
  table.className = "statTable";
  table.setAttribute("aria-label", title);
  const head = table.createTHead().insertRow();
  for (const label of headers) {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = label;
    head.append(th);
  }
  const body = table.createTBody();
  for (const values of rows) {
    const row = body.insertRow();
    for (const value of values) row.insertCell().textContent = value;
  }
  return table;
}
function showAverages(windows, out, tab) {
  const items = Object.entries(windows);
  if (!items.length) return;
  const strip = document.createElement("div");
  strip.className = "windows";
  for (const [n, s] of items) {
    const tile = document.createElement("article"),
      label = document.createElement("small"),
      value = document.createElement("strong");
    tile.className = "panel";
    label.textContent = "L" + n + " AVG";
    value.textContent = s.mean.toFixed(2);
    tile.append(label, value);
    strip.append(tile);
  }
  const table = statTable(
    "Distribution",
    ["Games", "Median", "SD", "Range"],
    items.map(([n, s]) => [
      "L" + n,
      s.median.toFixed(2),
      s.sd.toFixed(2),
      s.min + " – " + s.max,
    ]),
  );
  out.prepend(strip);
  out.append(
    tab === "Advanced" ? table : disclosure("Median, spread & range", table),
  );
}
function hitTable(d, key, line, out) {
  const games = d.games.filter((g) => g.season_type === "REG");
  const rows = [];
  for (const n of new Set([5, 10, 20, games.length])) {
    if (!n || n > games.length) continue;
    const values = games.slice(0, n).map((g) => g.stats[key]);
    if (!values.every(Number.isFinite)) {
      rows.push(["Last " + n, "—", "—", "—"]);
      continue;
    }
    const over = values.filter((x) => x > line).length,
      under = values.filter((x) => x < line).length;
    rows.push([
      "Last " + n,
      over + "/" + n + " (" + ((100 * over) / n).toFixed(1) + "%)",
      under + "/" + n,
      n - over - under + "/" + n,
    ]);
  }
  out.prepend(
    statTable("Historical hit rates", ["Games", "Over", "Under", "Push"], rows),
  );
  const note = document.createElement("small");
  note.textContent =
    "Historical only" +
    (rows.some((r) => r[1] === "—") ? " · — incomplete metric coverage" : "");
  out.append(note);
}
function gameRows(d, k, out) {
  const table = statTable(
    "Game log",
    ["Date", "Matchup", "Stat"],
    d.games.map((g) => [
      g.date,
      g.team +
        (g.venue_side === "away" ? " @ " : " vs ") +
        g.opponent +
        (g.season_type === "REG" ? "" : " · " + g.season_type),
      g.stats[k] ?? "—",
    ]),
  );
  out.append(table);
}
function splitRows(d, k, out) {
  const rows = ["home", "away", "neutral"].map((side) => {
    const a = d.games
      .filter((g) => g.season_type === "REG" && g.venue_side === side)
      .map((g) => g.stats[k])
      .filter(Number.isFinite);
    return [side, a.length, a.length ? average(a).toFixed(2) : "—"];
  });
  out.append(statTable("Venue splits", ["Venue", "Recorded", "Avg"], rows));
}
function matchup(d, out) {
  const { fixtures, defense } = d.context;
  const team = d.lastTeam || d.games[0].team;
  const dates = fixtures.filter(([, a, h]) => a === team || h === team);
  if (!dates.length) {
    out.append("Schedule unavailable");
    return;
  }
  const select = document.createElement("select");
  select.className = "search";
  select.setAttribute("aria-label", "Scheduled opponent");
  for (const [date, a, h] of dates)
    select.add(new Option(date + " · " + a + " at " + h, a === team ? h : a));
  const today = new Date().toLocaleDateString("sv-SE", {
    timeZone: "America/New_York",
  });
  const next = dates.findIndex(([date]) => date >= today);
  select.selectedIndex = next < 0 ? dates.length - 1 : next;
  const info = document.createElement("div");
  select.onchange = () => {
    const opp = select.value;
    const rows = (d.credit ? ["Points"] : ["Pass yds (gross)", "Rush yds"]).map(
      (label, i) => {
        const means = Object.fromEntries(
          Object.entries(defense || {}).flatMap(([t, games]) => {
            const values = games.map((g) => g[i]);
            return values.length && values.every(Number.isFinite)
              ? [[t, average(values)]]
              : [];
          }),
        );
        if (!Number.isFinite(means[opp])) return [label, "—", "—"];
        const values = Object.values(means);
        return [
          label,
          means[opp].toFixed(1),
          "#" +
            (1 + values.filter((x) => x < means[opp]).length) +
            "/" +
            values.length,
        ];
      },
    );
    info.replaceChildren(
      statTable(opp + " defense", [opp + " allowed", "Per game", "Rank"], rows),
    );
    const note = document.createElement("small");
    note.textContent =
      (defense?.[opp]?.length || 0) +
      " games · season to date, including later results";
    info.append(note);
  };
  out.append("Matchup · " + team, select, info);
  select.onchange();
}
function researchActions(d, key, out, add, line) {
  const values = d.games
    .filter((g) => g.season_type === "REG")
    .map((g) => g.stats[key]);
  const result = d.priorOnly ? null : backtest(values);
  if (!result)
    add(
      d.priorOnly
        ? "Prior season · no estimate"
        : "Insufficient data for forecast",
    );
  else {
    add(
      result.mae < result.benchmark
        ? "5-game estimate · " + result.estimate.toFixed(2) + " (experimental)"
        : "No improvement over last game · estimate withheld",
    );
    out.append(
      disclosure(
        "Walk-forward test",
        result.count +
          " predictions · mean absolute error " +
          result.mae.toFixed(2) +
          " vs " +
          result.benchmark.toFixed(2) +
          " repeating the previous game. Excludes matchup and lineup changes.",
      ),
    );
  }
  if (
    line.value === "" ||
    !Number.isFinite(line.valueAsNumber) ||
    values.length < 5 ||
    !values.slice(0, 5).every(Number.isFinite)
  )
    return;
  for (const side of ["Over", "Under"]) {
    const button = document.createElement("button");
    button.className = "btn secondary";
    button.textContent = "Add " + side + " " + line.value;
    button.onclick = () => {
      legs.push({
        name: d.name + " · " + key.replaceAll("_", " ") + " · L5",
        side,
        line: line.valueAsNumber,
        mean: average(values.slice(0, 5)),
      });
      renderLegs();
      switchTab("parlay");
    };
    out.append(button);
  }
}
if (typeof module !== "undefined") module.exports = { backtest, summarize };
