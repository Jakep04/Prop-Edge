import {
  bookmakers,
  selectedBooks,
  dailyMoneylines,
} from "./books-catalog.mjs";
import fanDuelDestination from "../book-links.js";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const sport = "americanfootball_nfl";
const teams = {
  ARI: "Arizona Cardinals",
  ATL: "Atlanta Falcons",
  BAL: "Baltimore Ravens",
  BUF: "Buffalo Bills",
  CAR: "Carolina Panthers",
  CHI: "Chicago Bears",
  CIN: "Cincinnati Bengals",
  CLE: "Cleveland Browns",
  DAL: "Dallas Cowboys",
  DEN: "Denver Broncos",
  DET: "Detroit Lions",
  GB: "Green Bay Packers",
  HOU: "Houston Texans",
  IND: "Indianapolis Colts",
  JAX: "Jacksonville Jaguars",
  KC: "Kansas City Chiefs",
  LA: "Los Angeles Rams",
  LAC: "Los Angeles Chargers",
  LV: "Las Vegas Raiders",
  MIA: "Miami Dolphins",
  MIN: "Minnesota Vikings",
  NE: "New England Patriots",
  NO: "New Orleans Saints",
  NYG: "New York Giants",
  NYJ: "New York Jets",
  PHI: "Philadelphia Eagles",
  PIT: "Pittsburgh Steelers",
  SEA: "Seattle Seahawks",
  SF: "San Francisco 49ers",
  TB: "Tampa Bay Buccaneers",
  TEN: "Tennessee Titans",
  WAS: "Washington Commanders",
};
const stats = {
  points: "points",
  rebounds: "rebounds",
  assists: "assists",
  threes: "threes",
  steals: "steals",
  blocks: "blocks",
  turnovers: "turnovers",
  points_rebounds_assists: "points_rebounds_assists",
  points_rebounds: "points_rebounds",
  points_assists: "points_assists",
  rebounds_assists: "rebounds_assists",
  pass_yds: "passing_yards",
  rush_yds: "rushing_yards",
  reception_yds: "receiving_yards",
  pass_attempts: "attempts",
  pass_completions: "completions",
  pass_interceptions: "passing_interceptions",
  pass_tds: "passing_tds",
  rush_attempts: "carries",
  rush_tds: "rushing_tds",
  receptions: "receptions",
  reception_tds: "receiving_tds",
};
const markets = ["pass_yds","rush_yds","reception_yds","receptions","pass_tds","pass_attempts","pass_completions","pass_interceptions","rush_attempts"].map(k => "player_" + k).concat(["pass_yds","rush_yds","reception_yds","receptions"].map(k => "player_" + k + "_alternate"));

const name = (s) =>
  typeof s === "string"
    ? s.trim().toLowerCase().replace(/[.']/g, "").replace(/\s+/g, " ")
    : "";
export function matchup(e, fixtures, now, league = "NFL") {
  if (
    !e ||
    e.sport_key !== (league === "NBA" ? "basketball_nba" : sport) ||
    !/^[a-f0-9]{32}$/.test(e.id) ||
    !(Date.parse(e.commence_time) > now)
  )
    return;
  const date = new Date(e.commence_time).toLocaleDateString("sv-SE", {
    timeZone: "America/New_York",
  });
  if (league === "NBA") {
    return fixtures.find(
      ([day, a, h]) =>
        day === date &&
        e.away_team?.endsWith(" " + a) &&
        e.home_team?.endsWith(" " + h),
    );
  }
  return fixtures.find(
    ([day, a, h]) =>
      date === day && teams[a] === e.away_team && teams[h] === e.home_team,
  );
}
export function normalizeEvent(
  event,
  data,
  fixtures,
  roster,
  now,
  league = "NFL",
) {
  const fixture = matchup(event, fixtures, now, league);
  if (
    !fixture ||
    !["id", "sport_key", "commence_time", "away_team", "home_team"].every(
      (k) => data?.[k] === event[k],
    )
  )
    throw Error("Event mismatch");
  const [date, away, home] = fixture;
  const players = roster.players.filter((p) =>
    [away, home].includes(p.last_recorded_team),
  );
  const offers = [];
  for (const b of data.bookmakers || []) {
    if (!b.title || typeof b.title !== "string" || !b.key) continue;
    for (const m of b.markets || []) {
      if (!/^player_[a-z0-9_]+$/.test(m.key)) continue;
      const key = m.key.slice(7).replace(/_alternate$/, "");
      const updated = Date.parse(m.last_update),
        expires = Math.min(
          updated + 15 * 60000,
          Date.parse(event.commence_time),
        );
      if (!(updated <= now && expires > now)) continue;
      for (const o of m.outcomes || []) {
        const matches = players.filter(
          (p) => name(p.name) === name(o.description),
        );
        if (
          matches.length !== 1 ||
          !matches[0].id ||
          (league === "NBA"
            ? !(
                matches[0].records > 0 &&
                matches[0].last_date >= roster.season + "-10-01" &&
                matches[0].last_date <= roster.asof
              )
            : !matches[0].confirmed || matches[0].week !== roster.week) ||
          !["Over", "Under"].includes(o.name) ||
          !Number.isFinite(o.point) ||
          !Number.isInteger(o.price) ||
          Math.abs(o.price) < 100
        )
          continue;
        const p = matches[0];
        const links = {
          selection: o.link,
          selectionId: o.sid,
          marketId: m.sid,
          game: b.link,
          gameId: b.sid,
        };
        const dest = fanDuelDestination(b.key, links);
        const verified =
          dest?.kind === "selection"
            ? { selection: o.link, selectionId: o.sid, marketId: m.sid || "" }
            : dest
              ? { game: b.link, gameId: b.sid }
              : null;
        offers.push({
          links: verified,
          player: p.id,
          playerName: p.name,
          team: p.last_recorded_team,
          event: event.id,
          book: b.title,
          bookId: b.key,
          market: stats[key] || "player_" + key,
          side: o.name,
          line: o.point,
          price: o.price,
          alternate: m.key.endsWith("_alternate"),
          updatedAt: m.last_update,
          expiresAt: new Date(expires).toISOString(),
        });
      }
    }
  }
  // A single outcome URL must not resolve to multiple distinct picks.
  const targets = new Map();
  for (const q of offers) {
    const url = q.links?.selection;
    if (!url) continue;
    const parsed = new URL(url);
    const key =
      parsed.searchParams.get("marketId") +
      ":" +
      parsed.searchParams.get("selectionId");
    const previous = targets.get(key) || [];
    previous.push(q);
    targets.set(key, previous);
  }
  for (const rows of targets.values()) {
    if (
      new Set(
        rows.map((q) => JSON.stringify([q.player, q.market, q.side, q.line])),
      ).size > 1
    )
      for (const q of rows) q.links = null;
  }
  return {
    league,
    id: event.id,
    startsAt: event.commence_time,
    date,
    away,
    home,
    offers,
  };
}
// Reserve team prices and the remaining scheduled baseline before expanding a slate.
export function reserve(now, league = "NBA") {
  const day = new Date(now);
  let total = 0;
  for (
    const month = day.getUTCMonth();
    day.getUTCMonth() === month;
    day.setUTCDate(day.getUTCDate() + 1)
  ) {
    total += dailyMoneylines;
    if (day.getTime() !== now || league !== "NBA") total += 6;
    if (
      [0, 4].includes(day.getUTCDay()) &&
      (day.getTime() !== now || league !== "NFL")
    )
      total += 8;
  }
  return total;
}

// A delayed scheduled run may land directly after another publication.
export function stillFresh(path, now) {
  try {
    const html = readFileSync(path, "utf8");
    for (const [, expires] of html.matchAll(/data-expires="([^"]+)"/g)) {
      if (Date.parse(expires) > now + 120000) return true;
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  return false;
}

// Rotate scarce requests across stat categories rather than always buying points/yards.
export function rotateMarkets(keys, now, gameIndex = 0) {
  const hour = Number(new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",hour:"numeric",hourCycle:"h23"}).format(now));
  const slot = [0,6,12,16,20].reduce((n,h,i)=>hour>=h?i:n,0);
  const day = Math.floor(now / 86400000);
  const main = keys.filter(k=>!k.endsWith("_alternate"));
  const alt = keys.filter(k=>k.endsWith("_alternate"));
  const offset = (day * 5 + slot + gameIndex) % main.length;
  const ordered = [...main.slice(offset),...main.slice(0,offset)];
  return [...ordered,...alt.sort((a,b)=>ordered.indexOf(a.replace(/_alternate$/,""))-ordered.indexOf(b.replace(/_alternate$/,"")))];
}
// Prefer missing event-specific markets, then the oldest collected market.
export function coverageMarkets(keys, now, gameId, league, gameIndex = 0, snapshot) {
  if (snapshot === undefined) {
    try { snapshot = readFileSync("data/" + league.toLowerCase() + "-lines.html", "utf8"); }
    catch (error) { if (error.code !== "ENOENT") throw error; snapshot = ""; }
  }
  const attr = (tag,key) => tag.match(new RegExp(' data-' + key + '="([^"]*)"'))?.[1];
  const coverage = new Map();
  for (const [card] of snapshot.matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/g)) {
    if (attr(card.slice(0,card.indexOf(">")+1),"id") !== gameId) continue;
    for (const [tag] of card.matchAll(/<option\b[^>]*>/g)) {
      const updated = Date.parse(attr(tag,"updated"));
      if (!Number.isFinite(updated) || updated > now) continue;
      const key = attr(tag,"market") + ":" + attr(tag,"alt");
      coverage.set(key,Math.max(coverage.get(key)||0,updated));
    }
  }
  const ordered = rotateMarkets(keys,now,gameIndex);
  const stamp = k => {
    const raw = k.slice(7).replace(/_alternate$/,"");
    return coverage.get((stats[raw] || raw) + ":" + Number(k.endsWith("_alternate"))) || 0;
  };
  return ordered.sort((a,b)=>stamp(a)-stamp(b));
}
export async function fetchDay({
  events,
  fixtures,
  roster,
  league,
  now,
  remaining,
  keys,
  get,
  date,
  limit = Infinity,
  pregame = process.env.PREGAME_ONLY === "true",
  automatic = process.env.GITHUB_EVENT_NAME === "schedule" ||
    process.env.AUTO_LINES === "true",
}) {
  const hour = new Date(now).getUTCHours();
  // Late refreshes use surplus only, including after UTC midnight.
  const retry = automatic && (hour < 4 || (league === "NFL" && hour >= 20));
  let floor = reserve(now, pregame || retry ? "surplus" : league);
  // Keep tomorrow's scheduled allocation, even after delayed or repeated runs.
  // Pace surplus over the remaining month. A pregame retry costs at most one
  // main/alternate pair and never draws on a regular run's reserve.
  if (automatic || pregame) {
    const day = new Date(now);
    const days =
      new Date(
        Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 0),
      ).getUTCDate() -
      day.getUTCDate() +
      1;
    // Hold back one extra pair per two future days on surplus-only runs.
    if (pregame || retry) floor += 2 * Math.floor((days - 1) / 2);
    const surplus = Math.max(
      0,
      remaining - reserve(now, "surplus") - (days - 1),
    );
    const allowance = pregame
      ? 2
      : (retry ? 2 : league === "NBA" ? 6 : 8) +
        2 * Math.floor(surplus / (2 * days));
    if (!Number.isInteger(remaining)) return;
    remaining = Math.min(remaining, floor + allowance);
  }
  const valid = events
    .filter(
      (e) =>
        matchup(e, fixtures, now, league) &&
        Date.parse(e.commence_time) > now + (pregame ? 300000 : 900000) &&
        (!pregame || Date.parse(e.commence_time) <= now + 75 * 60000),
    )
    .sort((a, b) => Date.parse(a.commence_time) - Date.parse(b.commence_time));
  const day =
    date ||
    (automatic || pregame
      ? new Date(now).toLocaleDateString("sv-SE", {
          timeZone: "America/New_York",
        })
      : valid.length && matchup(valid[0], fixtures, now, league)[0]);
  const seen = new Set();
  const games = valid
    .filter((e) => {
      const fixture = matchup(e, fixtures, now, league);
      const key = JSON.stringify(fixture);
      if (fixture[0] !== day || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, limit);
  if (pregame && games.length > 1) {
    // Rotate simultaneous starts instead of favoring the first listed matchup.
    const first = games[0].commence_time;
    const tied = games.filter((e) => e.commence_time === first).length;
    const index = Math.floor(now / 600000) % tied;
    [games[0], games[index]] = [games[index], games[0]];
  }
  const cards = [];
  const spread = automatic && !pregame && !retry;
  for (const [i, game] of games.entries()) {
    if (!Number.isInteger(remaining) || remaining - floor < (spread ? 1 : 2))
      break;
    // Regular scheduled runs cover one main market per game before alternates.
    const available = remaining - floor;
    const count =
      spread && available < 2 * (games.length - i)
        ? available > games.length - i
          ? 2
          : 1
        : Math.max(
            2,
            Math.min(
              keys.length,
              2 * Math.floor((available - 2 * (games.length - i - 1)) / 2),
            ),
          );
    const result = await get("/" + game.id + "/odds", {
      bookmakers,
      markets: (process.env.FIVE_REFRESH === "true" ? coverageMarkets(keys, now, game.id, league, i) : keys).slice(0, count).join(","),
      includeLinks: "true",
      includeSids: "true",
      oddsFormat: "american",
    }).catch(() => null);
    if (!result) break; // No reliable balance after a failed request.
    remaining = Math.min(remaining - count, result.remaining);
    try {
      const card = normalizeEvent(
        game,
        selectedBooks(result.body),
        fixtures,
        roster,
        now,
        league,
      );
      if (card.offers.length) cards.push(card);
    } catch {
      console.log("Skipped mismatched event");
    }
  }
  console.log(
    league,
    day,
    "matched events",
    games.length,
    "with offers",
    cards.length,
  );
  if (!cards.length) return;
  const [first, ...additional] = cards;
  return { ...first, additional };
}

export async function pilot(
  key,
  request = fetch,
  checkLinks = false,
  fullDay = false,
) {
  if (!key) throw Error("Missing key");
  const read = (k) => JSON.parse(readFileSync("data/nfl/" + k + ".json"));
  const { fixtures } = read("context"),
    roster = read("roster");
  async function get(path, params = {}) {
    const url = new URL(
      "https://api.the-odds-api.com/v4/sports/" + sport + "/events" + path,
    );
    url.search = new URLSearchParams({ ...params, apiKey: key });
    const res = await request(url, {
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      console.log("Provider status", res.status);
      throw Error();
    }
    const remaining = Number(res.headers.get("x-requests-remaining"));
    console.log(
      "Remaining credits",
      remaining,
      "Last cost",
      Number(res.headers.get("x-requests-last")),
    );
    return { body: await res.json(), remaining };
  }
  const { body, remaining } = await get("");
  const now = Date.now(),
    day = new Date(now);
  if (fullDay)
    return fetchDay({
      events: body,
      fixtures,
      roster,
      league: "NFL",
      now,
      remaining,
      keys: markets,
      get,
      date: process.env.SLATE_DATE,
    });
  // Reserve both existing moneyline requests at each of three daily refreshes.
  const days =
    new Date(
      Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 0),
    ).getUTCDate() -
    day.getUTCDate() +
    1;
  if (!(
    Number.isInteger(remaining) &&
    remaining >= days * dailyMoneylines + (checkLinks ? 2 : markets.length)
  )) {
    console.log("Quota reserve reached or unknown");
    return;
  }
  const upcoming = body
    .filter(
      (e) =>
        matchup(e, fixtures, now) && Date.parse(e.commence_time) > now + 900000,
    )
    .sort((a, b) => Date.parse(a.commence_time) - Date.parse(b.commence_time));
  const [event] = upcoming;
  if (!event) {
    console.log("No matching upcoming game");
    return;
  }
  const result = await get("/" + event.id + "/odds", {
    ...(checkLinks
      ? {
          bookmakers: "fanduel",
          markets: "player_pass_yds,player_pass_yds_alternate",
        }
      : { bookmakers, markets: markets.join(",") }),
    includeLinks: "true",
    includeSids: "true",
    oddsFormat: "american",
  });
  const normalized = normalizeEvent(
    event,
    selectedBooks(result.body),
    fixtures,
    roster,
    Date.now(),
  );
  const { date, away, home, offers } = normalized;
  console.log("Books", [...new Set(offers.map((q) => q.book))]);
  console.log(
    date,
    away,
    home,
    "returned books",
    result.body.bookmakers.length,
    "matched books",
    new Set(offers.map((o) => o.bookId)).size,
    "matched players",
    new Set(offers.map((o) => o.player)).size,
  );
  for (const market of new Set(offers.map((o) => o.market))) {
    const rows = offers.filter((o) => o.market === market);
    console.log(
      market,
      "main",
      rows.filter((o) => !o.alternate).length,
      "alternate",
      rows.filter((o) => o.alternate).length,
    );
  }
  const fd = offers.filter((q) => q.bookId === "fanduel");
  console.log(
    "Matched FanDuel outcomes",
    fd.length,
    "validated selection links",
    fd.filter((q) => q.links?.selection).length,
    "event fallbacks",
    fd.filter((q) => q.links?.game).length,
  );
  return normalized;
}
// Render a single app-specific control. Never persist provider JSON or request URLs.
// Merge only upcoming, previously normalized cards; newer quotes replace identical keys.
export function mergeLineCards(path, html, now = Date.now()) {
  let previous = "";
  try { previous = readFileSync(path, "utf8"); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  const cards = new Map();
  const attr = (tag, key) => tag.match(new RegExp(' data-' + key + '="([^"]*)"'))?.[1];
  for (const source of [previous, html]) {
    for (const [card] of source.matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/g)) {
      const header = card.slice(0, card.indexOf(">") + 1);
      const id = attr(header, "id");
      if (!id || !(Date.parse(attr(header, "start")) > now)) continue;
      const rows = new Map(cards.get(id)?.rows || []);
      for (const [row] of card.matchAll(/<option\b[^>]*>[\s\S]*?<\/option>/g)) {
        const tag = row.slice(0, row.indexOf(">") + 1);
        const key = JSON.stringify([...["player","provider","market","side","alt"].map(k => attr(tag,k)), attr(tag,"alt") === "1" ? attr(tag,"line") : null]);
        const updated = Date.parse(attr(tag,"updated"));
        if (!Number.isFinite(updated) || updated > now) continue;
        if (!rows.has(key) || updated >= rows.get(key).updated) rows.set(key,{row,updated});
      }
      cards.set(id,{card,rows});
    }
  }
  return [...cards.values()].map(({card,rows}) => card.replace(/(<select>)[\s\S]*?(<\/select>)/, (_,a,b) => a + [...rows.values()].map(x=>x.row).join("\n") + b)).join("\n");
}

export function renderCard(event) {
  const escape = (v) =>
    String(v)
      .replaceAll("&", "&amp;")
      .replaceAll('"', "&quot;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  const attrs = (obj) =>
    Object.entries(obj)
      .map(([k, v]) => "data-" + k + '="' + escape(v) + '"')
      .join(" ");
  const { id, date, away, home, startsAt, offers } = event;
  const rows = offers.map((q) => {
    const data = {
      ...(q.links ? { links: JSON.stringify(q.links) } : {}),
      player: q.player,
      name: q.playerName,
      team: q.team,
      book: q.book,
      provider: q.bookId,
      market: q.market,
      side: q.side,
      line: q.line,
      price: q.price,
      alt: Number(q.alternate),
      updated: q.updatedAt,
      expires: q.expiresAt,
    };
    return (
      "<option " +
      attrs(data) +
      ">" +
      escape(
        [
          q.playerName,
          q.market.replaceAll("_", " "),
          q.book,
          q.alternate ? "Alt" : "Main",
          q.side,
          q.line,
          q.price > 0 ? "+" + q.price : q.price,
        ].join(" · "),
      ) +
      "</option>"
    );
  });
  return (
    "<section " +
    attrs({
      id,
      league: event.league || "NFL",
      date,
      away,
      home,
      start: startsAt,
    }) +
    "><h3>" +
    escape(away + " @ " + home + " · " + date) +
    "</h3><label>Compare " +
    (event.league === "NBA" ? "NBA" : "NFL") +
    " lines<select>" +
    rows.join("\n") +
    "</select></label><small>The Odds API · Check prices with each book</small></section>"
  );
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const key = process.env.ODDS_API_KEY;
  const publish = process.argv.includes("--card");
  const day = new Date();
  // Include Monday, Saturday and special game days when surplus credits allow.
  const card = "data/nfl-lines.html";
  if (publish && process.env.GITHUB_EVENT_NAME === "schedule") {
    if (stillFresh(card, day.getTime())) process.exit(0);
    const today = day.toLocaleDateString("sv-SE", {
      timeZone: "America/New_York",
    });
    if (process.env.FIVE_REFRESH !== "true" && day.getUTCHours() < 16 && day.getUTCHours() >= 4) process.exit(0);
    if (
      !JSON.parse(readFileSync("data/nfl/context.json", "utf8")).fixtures.some(
        ([date]) => date === today,
      )
    )
      process.exit(0);
  }
  pilot(key, fetch, process.argv.includes("--check-links"), publish)
    .then((event) => {
      if (!event) return;
      const html = [event, ...(event.additional || [])]
        .map(renderCard)
        .join("\n");
      if (html.includes(key)) throw Error();
      if (publish)
        writeFileSync(
          card,
          mergeLineCards(card, html).replace(
            "<section ",
            '<section data-run="' + day.toISOString().slice(0, 10) + '" ',
          ),
        );
    })
    .catch(() => {
      console.error(
        "NFL pilot unavailable. No provider payload or request URL logged.",
      );
      process.exitCode = 1;
    });
}
