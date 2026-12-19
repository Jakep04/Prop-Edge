"""Inventory the public regular-season inputs. No network or sportsbook data."""
from collections import Counter
import json
import math
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data"
MARKETS = {
    "nfl": "passing_yards rushing_yards receiving_yards carries targets receptions".split(),
    "nba": "points rebounds assists threes field_goal_attempts turnovers".split(),
}


def read(path):
    return json.loads((DATA / (path + ".json")).read_text())


def numeric(x):
    return type(x) in (float, int) and math.isfinite(x)


def histories(league):
    nfl = league == "nfl"
    index = read("nfl/profiles/index" if nfl else "nba/index")
    if nfl:
        ctx = read("nfl/context")
        if ctx["retrieved_at"] != index["retrieved_at"]:
            raise ValueError("Mixed NFL snapshots")
    out = {}
    for player in index["players"]:
        pid = player["id"]
        games = []
        if nfl:
            profile = read("nfl/profiles/" + pid)
            if profile["id"] != pid or profile["retrieved_at"] != index["retrieved_at"]:
                raise ValueError("Mismatched NFL profile")
            for g in profile["games"]:
                if g["season_type"] == "REG":
                    stats = g["stats"]
                    red = ctx["red"].get(pid, {}).get(g["date"])
                    if red:
                        stats.update(zip(("red_zone_carries", "red_zone_targets"), red))
                    games.append((g["date"], g["team"], g["opponent"], g["venue_side"], stats))
            rows, keys = ctx["history"].get(pid, []), ctx["markets"]
        else:
            rows, keys = read("nba/" + pid), index["keys"]
            if len(rows) != player["records"]:
                raise ValueError("Mixed NBA snapshots")
        for date, team, opponent, venue, *values in rows:
            games.append((date, team, opponent, venue, dict(zip(keys, values, strict=True))))
        if pid in out or len({g[0] for g in games}) != len(games):
            raise ValueError("Duplicate identity or player day")
        out[pid] = sorted(games)
    return index["season"], out


def inventory(league):
    season, players = histories(league)
    games = [g for rows in players.values() for g in rows]
    return dict(season=season, players=len(players), games=len(games),
                first=min(g[0] for g in games), last=max(g[0] for g in games),
                venues=Counter(g[3] for g in games),
                recorded=Counter(k for g in games for k, v in g[4].items() if numeric(v)))


if __name__ == "__main__":
    print(json.dumps({k: inventory(k) for k in MARKETS}, indent=2, sort_keys=True))
