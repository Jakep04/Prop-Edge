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

function matchup(d, out) {
  const { fixtures, defense } = d.context;
  const team = d.lastTeam || d.games[0].team;
  const dates = fixtures.filter(([date, a, h]) => a === team || h === team);
  const select = document.createElement("select");
  select.className = "search";
  select.setAttribute("aria-label", "Scheduled opponent");
  for (const [date, a, h] of dates)
    select.add(new Option(date + " · " + a + " at " + h, a === team ? h : a));
  select.selectedIndex = Math.max(
    0,
    dates.findIndex(([date]) => date >= new Date().toISOString().slice(0, 10)),
  );
  const info = document.createElement("p");
  info.className = "panel";
  select.onchange = () => {
    const opp = select.value;
    info.textContent =
      opp +
      " · " +
      defense[opp].length +
      " games · " +
      (d.credit ? ["points"] : ["gross pass", "rush"])
        .map((label, i) => {
          const mean = (t) => average(defense[t].map((x) => x[i]));
          const rank =
            1 + Object.keys(defense).filter((t) => mean(t) < mean(opp)).length;
          return (
            label +
            (d.credit ? " allowed/game " : " yards allowed/game ") +
            mean(opp).toFixed(1) +
            " (#" +
            rank +
            "/" +
            Object.keys(defense).length +
            ")"
          );
        })
        .join(" · ") +
      " · Lowest first, full regular season to date. Historical comparisons include subsequent games.";
  };
  out.append("Schedule · last recorded team " + team, select, info);
  select.onchange();
}

function researchActions(d, key, out, add, line) {
  const values = d.games
    .filter((g) => g.season_type === "REG")
    .map((g) => g.stats[key]);
  const result = d.priorOnly ? null : backtest(values);
  if (d.priorOnly) add("Prior season only · forecast unavailable.");
  else if (!result)
    add(
      "Forecast unavailable · requires 10 complete rolling tests and five recent values.",
    );
  else {
    add(
      "Walk-forward test · " +
        result.count +
        " predictions · mean absolute error " +
        result.mae.toFixed(2) +
        " vs " +
        result.benchmark.toFixed(2) +
        " repeating the previous value.",
    );
    add(
      result.mae < result.benchmark
        ? "Next recorded game · five-game baseline " +
            result.estimate.toFixed(2) +
            " · exploratory, excludes lineup and matchup adjustments."
        : "Estimate withheld · no improvement over previous value.",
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
