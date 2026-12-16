function portrait(id, name) {
  const pic = document.createElement("img");
  pic.src = "assets/" + id + ".webp";
  pic.alt =
    id === "00-0036963" ? "Amon-Ra St. Brown, USC number 8 on the left" : "";
  pic.className = "portrait photo" + id;
  pic.loading = "lazy";
  return pic;
}
const extraPhotos = new Set([
  "00-0033873",
  "00-0034796",
  "00-0036389",
  "00-0036442",
  "00-0035700",
  "00-0032764",
  "00-0033280",
  "00-0036900",
  "00-0030506",
  "00-0036358",
  "00-0036963",
  "00-0038542",
  "2544",
  "203999",
  "203507",
  "1628369",
  "201142",
  "1630162",
  "1641705",
  "1628973",
  "1628378",
  "1626164",
  "203076",
  "1630178",
]);
function decoratePlayer(element, id, name) {
  if (
    !extraPhotos.has(id) &&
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

// Both feeds store measurements in inches and pounds. Suppress source sentinels.
function playerFacts(p, league) {
  const [height, weight, school, number, year, pick, country] = p.bio || [];
  const numeric = (x, min, max) => /^\d+$/.test(x) && +x >= min && +x <= max;
  const text = (s) =>
    s && !/^(NA|N\/A|unknown|none|null|-1|0)$/i.test(s.trim());
  const fields = [];
  if (numeric(number, 0, 99)) fields.push(["Listed jersey", "#" + number]);
  if (numeric(height, 55, 100))
    fields.push([
      "Height",
      Math.floor(height / 12) + "′ " + (height % 12) + "″",
    ]);
  if (numeric(weight, 100, 500)) fields.push(["Weight", weight + " lb"]);
  if (text(school)) fields.push(["School", school]);
  if (text(country)) fields.push(["Country", country]);
  if (numeric(year, 1950, new Date().getFullYear()))
    fields.push([league === "NFL" ? "Entry year" : "Draft year", year]);
  if (numeric(pick, 1, 400)) fields.push(["Draft pick", "#" + pick]);
  return fields;
}
function attachBio(p, league, d) {
  const list = document.createElement("dl");
  list.className = "bioFacts";
  const facts = playerFacts(p, league);
  for (const [label, value] of facts) {
    const box = document.createElement("div"),
      dt = document.createElement("dt"),
      dd = document.createElement("dd");
    dt.textContent = label;
    dd.textContent = value;
    box.append(dt, dd);
    list.append(box);
  }
  const panel = $("bioPanel");
  panel.replaceChildren(list);
  if (!d.games.length) {
    $("profileTabs").replaceChildren();
    const msg = document.createElement("p");
    msg.textContent =
      "No verified regular-season game records available for this player.";
    msg.className = "panel";
    const credit = document.createElement("small");
    credit.textContent =
      league === "NFL"
        ? "nflverse roster · " + d.season + " · week " + p.week
        : "Eoin A Moore / Kaggle · last listed " + p.last_date;
    $("profileBody").replaceChildren(msg, credit);
  }
}
