(() => {
  const output = $("snapshotOutput"),
    key = $("providerKey"),
    provider = $("provider");
  let requestId = 0;
  function reset() {
    requestId++;
    key.value = "";
    output.replaceChildren();
    $("snapshotLoad").disabled = false;
    $("snapshots").hidden = !["NFL", "NBA"].includes(sport);
    $("providerLink").href =
      provider.value === "odds"
        ? "https://the-odds-api.com/"
        : "https://www.balldontlie.io/";
  }
  provider.onchange = reset;
  document
    .querySelectorAll(".tab")
    .forEach((t) => t.addEventListener("click", reset));
  window.addEventListener("pagehide", reset);
  $("snapshots").ontoggle = () => {
    if (!$("snapshots").open) reset();
  };
  const line = (root, text) => {
    const p = document.createElement("p");
    p.className = "panel";
    p.textContent = text;
    root.append(p);
  };
  function scores(payload) {
    if (!Array.isArray(payload.data)) throw Error();
    return payload.data.map((g) => {
      const a = g.visitor_team?.full_name,
        h = g.home_team?.full_name;
      if (!a || !h || !g.status_state) throw Error();
      const values = [g.visitor_team_score, g.home_team_score];
      const valid =
        ["in_progress", "final"].includes(g.status_state) &&
        values.every((v) => Number.isInteger(v) && v >= 0);
      return [
        a + " at " + h,
        g.status_state.replaceAll("_", " "),
        valid ? values.join(" – ") : "Score unavailable",
        g.time,
      ]
        .filter(Boolean)
        .join(" · ");
    });
  }
  function prices(events) {
    if (!Array.isArray(events)) throw Error();
    const rows = [];
    for (const e of events) {
      if (!e.away_team || !e.home_team) continue;
      for (const b of e.bookmakers || []) {
        const market = b.markets?.find((m) => m.key === "h2h");
        if (!market || !b.title) continue;
        const timestamp = Date.parse(market.last_update || b.last_update);
        if (!Number.isFinite(timestamp)) continue;
        const offers = market.outcomes.filter(
          (o) =>
            o.name && Number.isInteger(o.price) && Math.abs(o.price) >= 100,
        );
        if (
          ![e.away_team, e.home_team].every((t) =>
            offers.some((o) => o.name === t),
          )
        )
          continue;
        rows.push(
          [
            b.title,
            offers
              .map((o) => o.name + " " + (o.price > 0 ? "+" : "") + o.price)
              .join(" / "),
            "Updated " + new Date(timestamp).toLocaleString(),
          ].join(" · "),
        );
      }
    }
    return rows;
  }
  $("snapshotLoad").onclick = async () => {
    const secret = key.value.trim();
    key.value = "";
    if (!secret) {
      output.textContent = "Enter a free API key for this provider.";
      return;
    }
    const id = ++requestId;
    const nba = sport === "NBA",
      odds = provider.value === "odds";
    const day = new Date().toLocaleDateString("sv-SE", {
      timeZone: "America/New_York",
    });
    const url = odds
      ? "https://api.the-odds-api.com/v4/sports/" +
        (nba ? "basketball_nba" : "americanfootball_nfl") +
        "/odds/?bookmakers=fanduel,draftkings,espnbet&markets=h2h&oddsFormat=american&apiKey=" +
        encodeURIComponent(secret)
      : "https://api.balldontlie.io/" +
        (nba ? "" : "nfl/") +
        "v1/games?per_page=100&dates[]=" +
        day;
    output.textContent = "Fetching snapshot…";
    $("snapshotLoad").disabled = true;
    try {
      const r = await fetch(url, {
        headers: odds ? {} : { Authorization: secret },
        signal: AbortSignal.timeout(15000),
        redirect: "error",
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
      });
      if (!r.ok) throw Error();
      const rows = (odds ? prices : scores)(await r.json());
      if (id !== requestId) return;
      output.textContent =
        sport +
        " · " +
        (odds ? "The Odds API · moneyline" : "BALLDONTLIE · " + day + " ET") +
        " · retrieved " +
        new Date().toLocaleString();
      if (!rows.length) line(output, "No supported records returned.");
      for (const row of rows) line(output, row);
    } catch {
      if (id === requestId)
        output.textContent =
          "Unavailable. Check the provider, free key and quota.";
    } finally {
      if (id === requestId) $("snapshotLoad").disabled = false;
    }
  };
  $("validation").ontoggle = async () => {
    if (!$("validation").open) return;
    const root = $("forwardResults");
    try {
      const { day, summary } = await localJSON("performance");
      root.textContent =
        "Through " +
        day +
        " UTC · frozen estimates for the next regular-season record. Same-day and late backfills excluded.";
      line(root,"MAE is the average absolute miss in stat units. Lower is better. Bias is estimate minus result. Positive means overestimation. Frozen predictions are scored on the next eligible record, not against a sportsbook line.");
      for (const [name, r] of Object.entries(summary)) {
        const label = r.league || (name.includes("yards") ? "NFL" : "NBA");
        line(
          root,
          label +
            " · " +
            name.replaceAll("_", " ") +
            " · " +
            r.pending +
            " pending · " +
            r.excluded +
            " excluded · " +
            (r.n
              ? r.n +
                " scored · mean absolute error " +
                (r.error / r.n).toFixed(2) +
                " vs " +
                (r.benchmark / r.n).toFixed(2) +
                " repeating last value" + (Number.isFinite(r.signed)?
                " · Bias "+(r.signed/r.n).toFixed(2)+" · Closer "+r.closer+"/"+r.n+" · "+r.tied+" tied · "+r.players+" players · Last result "+r.lastScored:"")
              : "Awaiting results"),
        );
      }
    } catch {
      root.textContent = "Forward results unavailable.";
    }
  };
})();

(() => {
  let version = 0;
  async function scheduledCards() {
    const node = $("scheduledCards"),
      current = ++version,
      league = sport.toLowerCase();
    node.replaceChildren();
    if (!$("snapshots").open || !["nba", "nfl"].includes(league)) return;
    for (const type of ["score", "odds"]) {
      const card = document.createElement("div");
      card.className = "panel";
      const title = document.createElement("strong");
      title.textContent =
        type === "score"
          ? "BALLDONTLIE · game scores"
          : "The Odds API · selected US moneylines";
      const status = document.createElement("p");
      status.textContent = "Loading…";
      card.append(title, status);
      node.append(card);
      try {
        const r = await fetch("./data/" + league + "-" + type + ".html", {
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
        });
        if (!r.ok) throw Error();
        const doc = new DOMParser().parseFromString(
          await r.text(),
          "text/html",
        );
        if (current !== version) return;
        const stamp = Date.parse(
          doc.querySelector("section time")?.textContent,
        );
        const age = Date.now() - stamp;
        if (!Number.isFinite(age) || age < 0 || age > 6 * 3600000)
          throw Error();
        const lines = doc.querySelectorAll("section p");
        status.textContent =
          "Snapshot · " +
          new Date(stamp).toLocaleString() +
          (lines.length ? " · verify before use" : " · no eligible results");
        for (const line of lines) {
          const row = document.createElement("p");
          row.textContent = line.textContent;
          card.append(row);
        }
      } catch {
        status.textContent = "No recent automatic snapshot available.";
      }
    }
  }
  $("snapshots").addEventListener("toggle", scheduledCards);
  document
    .querySelectorAll(".tab")
    .forEach((t) => t.addEventListener("click", scheduledCards));
})();

// Public snapshots only. No personal key, odds request or continuous data claim.
let trackerRequest = 0,
  trackerExpiry;
async function updateGameTracker() {
  if (document.hidden || !$("games").classList.contains("active")) return;
  const league = sport;
  const nba = league === "NBA";
  const link = $("officialGames"),
    out = $("currentScores");
  const token = ++trackerRequest;
  link.href = nba ? "https://www.nba.com/games" : "https://www.nfl.com/scores";
  link.textContent = league + " scores & box scores ↗";
  if (out.dataset.sport !== league) {
    out.dataset.sport = league;
    out.textContent = "Checking scores…";
  }
  const unavailable = () => {
    if (token === trackerRequest)
      out.textContent = "No recent scores · Check the league site";
  };
  try {
    const response = await fetch(
      "./data/" + league.toLowerCase() + "-score.html",
      { cache: "no-store", signal: AbortSignal.timeout(8000) },
    );
    if (!response.ok) throw Error();
    const doc = new DOMParser().parseFromString(
      await response.text(),
      "text/html",
    );
    if (token !== trackerRequest || league !== sport) return;
    const stamp = Date.parse(doc.querySelector("section time")?.textContent),
      age = Date.now() - stamp;
    const rows = Array.from(doc.querySelectorAll("section p"), (el) =>
      el.textContent.trim(),
    ).filter(Boolean);
    if (!rows.length || !(age >= 0 && age < 900000)) return unavailable();
    const offset = out.querySelector(".scoreRail")?.scrollLeft || 0;
    clearTimeout(trackerExpiry);
    out.replaceChildren(
      node(
        "small",
        "BALLDONTLIE · As of " +
          new Date(stamp).toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit",
            timeZoneName: "short",
          }),
      ),
    );
    const rail = node("div", null, "scoreRail");
    for (const row of rows) rail.append(node("p", row));
    out.append(rail);
    rail.scrollLeft = offset;
    trackerExpiry = setTimeout(unavailable, 900000 - age);
  } catch {
    unavailable();
  }
}
setInterval(updateGameTracker, 60000);
document.addEventListener("visibilitychange", updateGameTracker);
document
  .querySelectorAll(".tab")
  .forEach((b) => b.addEventListener("click", updateGameTracker));
