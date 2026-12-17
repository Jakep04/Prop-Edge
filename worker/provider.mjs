import { sports, markets, books, teams, oddsURL } from "./catalog.mjs";
const clean = (name) =>
  typeof name === "string"
    ? name
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .replace(/['’.]/g, "")
        .replace(/\s+/g, " ")
        .trim()
    : "";
const eastern = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/New_York",
});
export function indexRoster(league, roster, fixtures) {
  const players = new Map();
  for (const p of roster.players) {
    if (
      !p.id ||
      !(league === "NFL"
        ? p.confirmed && p.week === roster.week
        : p.records > 0 &&
          p.last_date >= roster.season + "-10-01" &&
          p.last_date <= roster.asof)
    )
      continue;
    const k = clean(p.name);
    if (!players.has(k)) players.set(k, []);
    players.get(k).push(p);
  }
  return { league, players, fixtures };
}
export function normalize(e, ctx, now) {
  const { league, players, fixtures } = ctx;
  const start = Date.parse(e.commence_time);
  if (
    e.sport_key !== sports[league] ||
    typeof e.id !== "string" ||
    !e.id ||
    e.live ||
    e.is_outright ||
    !(start > now)
  )
    return;
  const date = eastern.format(start);
  const teamMatch = (name, id) =>
    league === "NFL" ? teams[id] === name : name?.endsWith(" " + id);
  const games = fixtures.filter(
    ([day, a, h]) =>
      day === date && teamMatch(e.away_team, a) && teamMatch(e.home_team, h),
  );
  if (games.length !== 1) return;
  const [, away, home] = games[0];
  const byPlayer = new Map();
  for (const b of e.bookmakers) {
    if (!Object.hasOwn(books, b.key) || b.fee_rule || b.same_prices_as)
      continue;
    for (const m of b.markets) {
      const stat = m.key?.startsWith("player_") && m.key.slice(7);
      const t = Date.parse(m.last_update);
      if (
        !Object.hasOwn(markets[league], stat) ||
        m.period ||
        m.suspended_at ||
        !(t <= now && now - t < 600000)
      )
        continue;
      for (const o of m.outcomes) {
        const kind = o.line_type ?? m.line_type ?? "main";
        if (
          !["main", "alternate"].includes(kind) ||
          !["Over", "Under"].includes(o.name) ||
          !Number.isFinite(o.point) ||
          !Number.isSafeInteger(o.price) ||
          Math.abs(o.price) < 100 ||
          o.dfs_odds_type ||
          o.payout_multiplier != null ||
          o.allowed_wager_types != null ||
          Date.parse(o.last_seen_at) !== t
        )
          continue;
        const matches = players.get(clean(o.description))?.filter((p) => {
          const team = p.last_recorded_team;
          return (
            [away, home].includes(team) &&
            (!o.player_team ||
              o.player_team === (team === away ? e.away_team : e.home_team))
          );
        });
        if (matches?.length !== 1) continue;
        const id = matches[0].id;
        if (!byPlayer.has(id)) byPlayer.set(id, new Map());
        const map = byPlayer.get(id);
        const key = [stat, b.key, o.name, o.point].join("/");
        const previous = map.get(key);
        if (!previous || previous[5] < t)
          map.set(key, [
            markets[league][stat],
            b.key,
            o.name,
            o.point,
            o.price,
            t,
            kind === "alternate",
          ]);
        else if (previous[5] === t && previous[4] !== o.price)
          previous[4] = null;
      }
    }
  }
  const entries = [];
  for (const [id, rows] of byPlayer) {
    const values = [...rows.values()].filter((r) => r[4] != null);
    if (values.length) entries.push([id, values]);
  }
  if (entries.length)
    return {
      league,
      date,
      away,
      home,
      startsAt: new Date(start).toISOString(),
      players: Object.fromEntries(entries),
    };
}

// The bulk endpoint can exceed isolate memory. Frame only complete event objects.
export async function* events(stream) {
  let state = "start",
    depth = 0,
    quoted = false,
    escape = false,
    buf = "",
    total = 0;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  for await (const bytes of stream) {
    total += bytes.length;
    if (total > 300_000_000) throw Error("oversize");
    const s = decoder.decode(bytes, { stream: true });
    let from = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (!depth) {
        if (/\s/.test(c)) continue;
        if (state === "start" && c === "[") {
          state = "first";
          continue;
        }
        if (state === "after" && c === ",") {
          state = "next";
          continue;
        }
        if ((state === "first" || state === "after") && c === "]") {
          state = "done";
          continue;
        }
        if ((state !== "first" && state !== "next") || c !== "{")
          throw Error("schema");
        from = i;
        depth = 1;
        continue;
      }
      if (escape) {
        escape = false;
        continue;
      }
      if (quoted && c === "\\") {
        escape = true;
        continue;
      }
      if (c === '"') {
        quoted = !quoted;
        continue;
      }
      if (quoted) continue;
      if (c === "{") depth++;
      if (c === "}" && !--depth) {
        buf += s.slice(from, i + 1);
        if (buf.length <= 16000000) yield JSON.parse(buf);
        else throw Error("large game");
        buf = "";
        state = "after";
      }
    }
    if (depth) buf += s.slice(from);
    if (buf.length > 16000000) throw Error("large game");
  }
  if (decoder.decode() || state !== "done") throw Error("incomplete");
}
export async function collect(
  ctx,
  key,
  fetcher = fetch,
  now = Date.now(),
  observe = () => {},
) {
  if (!key) throw Error("no key");
  const res = await fetcher(oddsURL(ctx.league), {
    headers: { "X-API-Key": key },
    redirect: "manual",
    signal: AbortSignal.timeout(25000),
  });
  const left = Number(res.headers.get("X-Daily-Remaining"));
  const blocked =
    res.status === 429 ||
    res.status === 401 ||
    res.status === 403 ||
    (res.ok &&
      (Number(res.headers.get("X-Daily-Limit")) !== 1000 ||
        !Number.isInteger(left) ||
        left <= 100));
  observe({ status: res.status, blocked, remaining: left });
  if (!res.ok || blocked) throw Error("provider");
  const games = new Map();
  for await (const e of events(res.body)) {
    const game = normalize(e, ctx, now);
    if (!game) continue;
    const k = [game.date, game.away, game.home].join("/");
    games.set(k, games.has(k) ? null : game);
  }
  return [...games.values()].filter(Boolean);
}
