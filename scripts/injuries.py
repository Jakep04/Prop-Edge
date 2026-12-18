"""Publish game designations only, matched to the dated nflverse release and fixture."""
import csv
import hashlib
import io
import json
import re
from collections import Counter
from datetime import UTC, datetime
from pathlib import Path
from urllib.request import urlopen
from zoneinfo import ZoneInfo

NFL = Path("data/nfl")
META = "https://api.github.com/repos/nflverse/nflverse-data/releases/tags/injuries"
BASE = "https://github.com/nflverse/nflverse-data/releases/download/injuries/"
SCHEDULE = "https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv"


def fetch(url):
    with urlopen(url, timeout=20) as response:
        data = response.read(20_000_001)
    if len(data) > 20_000_000:
        raise ValueError("Unexpected response size")
    return data


def rows(data):
    return list(csv.DictReader(io.StringIO(data.decode("utf-8-sig"))))


def build(season, roster, schedule, board, reports, stamp):
    week = str(roster["week"])
    games = {}
    valid = {(date, a, h) for date, a, h, x, y, *_ in board if x is None and y is None}
    release_day = datetime.fromisoformat(stamp).astimezone(ZoneInfo("America/New_York")).date()
    for g in schedule:
        if (g["season"], g["week"], g["game_type"]) != (str(season), week, "REG"):
            continue
        game = (g["gameday"], g["away_team"], g["home_team"])
        if game not in valid or g["away_score"] or g["home_score"]:
            continue
        if not 0 <= (datetime.fromisoformat(game[0]).date() - release_day).days <= 7:
            continue
        for team in game[1:]:
            if team in games:
                raise ValueError("Ambiguous team week")
            games[team] = game
    players = {p["id"]: p for p in roster["players"] if p["id"]}
    current = [r for r in reports if (r["season"], r["week"], r["season_type"], r["game_type"])
               == (str(season), week, "REG", "REG")]
    counts = Counter(r["gsis_id"] for r in current)
    items = []
    for r in current:
        pid, team, status = r["gsis_id"], r["team"], r["report_status"]
        player = players.get(pid)
        if (status not in ("Out", "Doubtful", "Questionable") or team not in games
                or counts[pid] != 1 or not re.fullmatch(r"\d{2}-\d+", pid)
                or not player or player["last_recorded_team"] != team
                or player["name"] != r["full_name"] or str(player["week"]) != week):
            continue
        date, away, home = games[team]
        items.append(dict(id=pid, name=player["name"], team=team, status=status,
                          date=date, away=away, home=home))
    return dict(league="NFL", published=stamp, week=roster["week"], reports=items)


def main():
    def read(name):
        return json.loads((NFL / name).read_text())

    index, roster = read("profiles/index.json"), read("roster.json")
    if index["retrieved_at"] != roster["retrieved_at"]:
        raise ValueError("Mixed roster versions")
    season = index["season"]
    name = f"injuries_{season}.csv"
    asset, = [a for a in json.loads(fetch(META))["assets"] if a["name"] == name]
    stamp = asset["updated_at"]
    age = (datetime.now(UTC) - datetime.fromisoformat(stamp)).total_seconds()
    if not 0 <= age < 36 * 3600:
        raise ValueError("Stale injury release")
    raw = fetch(BASE + name)
    if asset["digest"] != "sha256:" + hashlib.sha256(raw).hexdigest():
        raise ValueError("Injury release changed during download")
    result = build(season, roster, rows(fetch(SCHEDULE)), read("board.json"), rows(raw), stamp)
    (NFL / "injuries.json").write_text(json.dumps(result, separators=(",", ":")) + "\n")
    print(len(result["reports"]), "matched NFL game designations", stamp)


if __name__ == "__main__":
    main()
