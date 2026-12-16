function portrait(id, name) {
  const pic = document.createElement("img");
  pic.src = "assets/" + id + ".webp";
  pic.alt = "";
  pic.className = "portrait photo" + id;
  pic.loading = "lazy";
  return pic;
}
function decoratePlayer(element, id, name) {
  if (
    !Object.values(featured)
      .flat()
      .some(([key]) => key === id)
  )
    return;
  element.prepend(portrait(id, name));
  element.classList.add("pictured");
}
const featured = {
  NFL: [
    ["00-0034857", "passing_yards"],
    ["00-0034844", "rushing_yards"],
    ["00-0036322", "receiving_yards"],
  ],
  NBA: [
    ["1629029", "points"],
    ["201939", "threes"],
    ["1628983", "assists"],
  ],
};
let pulseVersion = 0;
async function updatePulse() {
  const league = sport,
    version = ++pulseVersion;
  document.body.dataset.league = league;
  const target = $("pulse");
  target.replaceChildren();
  const nfl = league === "NFL";
  $("subject").textContent = nfl ? "Josh Allen" : "Stephen Curry";
  $("author").textContent = nfl ? "© All-Pro Reels" : "© Keith Allison";

  const index = await localJSON(nfl ? "nfl/profiles/index" : "nba/index").catch(
    () => null,
  );
  if (version !== pulseVersion) return;
  if (!index) {
    target.textContent = "Trends unavailable";
    return;
  }
  for (const [id, k] of featured[league]) {
    const card = document.createElement("button");
    card.className = "pulseCard";
    card.textContent = "Loading trend…";
    target.append(card);
    (async () => {
      const p = index.players.find((p) => p.id === id);
      const data = await localJSON((nfl ? "nfl/profiles/" : "nba/") + id);
      if (nfl && data.retrieved_at !== index.retrieved_at) throw Error();
      const games = nfl
        ? data.games.filter((g) => g.season_type === "REG")
        : data;
      const v = games
        .slice(0, 5)
        .map((g) => (nfl ? g.stats[k] : g[4 + index.keys.indexOf(k)]))
        .reverse();
      if (!p || v.length !== 5 || !v.every(Number.isFinite)) throw Error();
      const lo = Math.min(...v),
        span = Math.max(...v) - lo || 1;
      const pts = v.map((n, i) => [4 + 32 * i, 41 - (34 * (n - lo)) / span]);
      const path = "M" + pts.join(" L");
      const name = p.name
        .split(" ")
        .map((x) => x[0])
        .slice(0, 2)
        .join("");
      card.innerHTML =
        '<div class="pulseTitle"><i>' +
        esc(name) +
        "</i><div><strong>" +
        esc(p.name) +
        "</strong><small>" +
        esc(p.last_recorded_team) +
        " · " +
        k.replaceAll("_", " ") +
        '</small></div><span>⟶</span></div><div class="pulseStats"><div>' +
        average(v).toFixed(1) +
        '<small>AVG</small></div><svg viewBox="0 0 136 50" role="img" aria-label="Oldest first, ' +
        v.join(", ") +
        '"><defs><linearGradient id="g' +
        id +
        '" x2="0" y2="1"><stop stop-color="#ffc864" stop-opacity=".4"/><stop offset="1" stop-color="#ffc864" stop-opacity="0"/></linearGradient></defs><path fill="url(#g' +
        id +
        ')" d="' +
        path +
        ' V50 H4Z"/><path stroke="#ffd17a" stroke-width="2" fill="none" d="' +
        path +
        '"/>' +
        pts
          .map(
            ([x, y], i) =>
              '<circle fill="#ffda86" cx="' +
              x +
              '" cy="' +
              y +
              '" r="2.6"><title>' +
              v[i] +
              "</title></circle>",
          )
          .join("") +
        "</svg></div>";
      card.querySelector("i").replaceWith(portrait(id, p.name));
      card.onclick = async () => {
        $("playerSearch").value = p.name;
        navigate("research");
        await openDirectory(league);
        const link = $("nflResults").querySelector('[data-id="' + id + '"]');
        if (link) {
          await link.onclick();
          if (selectedProfile?.nflData?.name === p.name) {
            selectedProfile.market = k;
            renderProfile("Overview");
          }
        }
      };
    })().catch(() => {
      card.textContent = "Five-game trend unavailable";
      card.disabled = true;
    });
  }
}
function plotHistory(d, k, out, line) {
  const sample = d.games
    .filter((g) => g.season_type === "REG")
    .slice(0, 20)
    .reverse();
  const v = sample.map((g) => g.stats[k]);
  const valid = v.filter(Number.isFinite);
  if (!valid.length) return;
  const chart = document.createElement("div"),
    label = document.createElement("small"),
    bars = document.createElement("div");
  chart.className = "history";
  bars.className = "bars";
  const limit = line.valueAsNumber,
    has = Number.isFinite(limit);
  const lo = Math.min(0, ...valid, has ? limit : 0),
    hi = Math.max(0, ...valid, has ? limit : 0),
    span = hi - lo || 1;
  const y = (x) => (100 * (x - lo)) / span;
  label.textContent =
    "Last " +
    v.length +
    " records · oldest first · " +
    valid.length +
    " available";
  for (const [i, g] of sample.entries()) {
    const b = document.createElement("button"),
      value = v[i];
    const note =
      g.date + " · vs " + g.opponent + " · " + (value ?? "Unavailable");
    b.setAttribute("aria-label", note);
    b.onclick = b.onfocus = b.onmouseenter = () => (label.textContent = note);
    const bar = document.createElement("i");
    if (Number.isFinite(value)) {
      bar.style.height = Math.max(1, Math.abs(y(value) - y(0))) + "%";
      bar.style.bottom = Math.min(y(0), y(value)) + "%";
      if (has && value <= limit)
        bar.style.background = value === limit ? "white" : "#737987";
    }
    b.append(bar);
    bars.append(b);
  }
  if (has) {
    const ref = document.createElement("div");
    ref.style.bottom = y(limit) + "%";
    bars.append(ref);
  }
  chart.append(label, bars);
  out.append(chart);
}
new MutationObserver(() => ($("slipSize").textContent = legs.length)).observe(
  $("legCount"),
  { childList: true },
);
document.querySelectorAll(".tab").forEach((t) =>
  t.addEventListener("click", () => {
    switchTab("home");
    updatePulse();
  }),
);
updatePulse();
