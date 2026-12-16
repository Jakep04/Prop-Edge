"""Compare local season records to separately obtained final ESPN box scores.

Run from repository root with a directory of {event_id}.json summary responses.
No downloads, credentials, writes or third-party payloads in the application.
"""

import argparse
import json
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo


def read(path):
    return json.loads(Path(path).read_text())


def name(value):
    raw = unicodedata.normalize("NFKD", value.lower())
    return re.sub("[^a-z0-9]", "", raw)


def records(league):
    nba = league == "nba"
    base = Path("data/nba" if nba else "data/nfl/profiles")
    index = read(base / "index.json")
    result = defaultdict(list)
    for player in index["players"]:
        logs = read(base / (player["id"] + ".json"))
        for row in logs if nba else logs["games"]:
            if nba:
                day, team, opponent = row[:3]
                stats = dict(zip(index["keys"], row[4:], strict=True))
            else:
                day, team, opponent, stats = (
                    row[k] for k in ("date", "team", "opponent", "stats")
                )
            result[day, team, opponent, name(player["name"])].append(stats)
    return result


def check(league, paths):
    local = records(league)
    nba = league == "nba"
    totals = Counter()
    # Reviewed event-specific display names. Never used to match odds or rewrite profiles.
    aliases = {
        ("401873110", "Kyle Pitts Sr."): "Kyle Pitts",
        ("401873111", "Carlos Washington Jr."): "Carlos Washington",
        ("401873114", "Anthony Richardson Sr."): "Anthony Richardson",
        ("401873114", "Drew Ogletree"): "Andrew Ogletree",
        ("401873115", "Travis Etienne Jr."): "Travis Etienne",
        ("401873116", "Matt Hibner"): "Matthew Hibner",
        ("401873118", "Oronde Gadsden"): "Oronde Gadsden II",
        ("401873122", "James Cook III"): "James Cook",
    }
    seen = set()
    for path in paths:
        data = read(path)
        game = data["header"]["competitions"][0]
        if (
            str(data["header"]["id"]) != path.stem
            or not game["status"]["type"]["completed"]
        ):
            raise ValueError(f"Wrong or unfinished event {path.stem}")
        day = (
            datetime.fromisoformat(game["date"])
            .astimezone(ZoneInfo("America/New_York"))
            .date()
            .isoformat()
        )
        boxes = data["boxscore"]["players"]
        teams = [b["team"]["name" if nba else "abbreviation"] for b in boxes]
        if not nba:
            teams = [{"WSH": "WAS", "LAR": "LA"}.get(t, t) for t in teams]
        if len(set(teams)) != 2 or len(teams) != 2 or path.stem in seen:
            raise ValueError("Invalid or duplicate matchup")
        seen.add(path.stem)
        before = totals["checked"]
        for i, box in enumerate(boxes):
            for group in box["statistics"]:
                kind = group.get("name")
                if not nba and kind not in ("passing", "rushing", "receiving"):
                    continue
                fields = (
                    {"PTS": "points", "REB": "rebounds", "AST": "assists"}
                    if nba
                    else {"YDS": kind + "_yards"}
                )
                for p in group["athletes"]:
                    if p.get("didNotPlay") or not p.get("stats"):
                        continue
                    player = p["athlete"]["displayName"]
                    matches = local[
                        day,
                        teams[i],
                        teams[1 - i],
                        name(aliases.get((path.stem, player), player)),
                    ]
                    for label, key in fields.items():
                        value = p["stats"][group["labels"].index(label)]
                        if len(matches) != 1 or not re.fullmatch(r"-?\d+", value):
                            totals["unmatched"] += 1
                            print("Unmatched", path.stem, player, key)
                            continue
                        totals["checked"] += 1
                        if matches[0].get(key) != int(value):
                            totals["mismatches"] += 1
                            print(
                                "Mismatch",
                                path.stem,
                                player,
                                key,
                                matches[0].get(key),
                                value,
                            )
        if totals["checked"] == before:
            raise ValueError(f"No matches for {path.stem}")
    print(league, len(paths), "games", dict(totals))
    return totals["mismatches"] + totals["unmatched"]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("league", choices=("nba", "nfl"))
    parser.add_argument("files", type=Path, nargs="+")
    args = parser.parse_args()
    raise SystemExit(int(bool(check(args.league, args.files))))
