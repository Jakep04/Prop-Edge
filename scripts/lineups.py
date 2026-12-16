"""Join depth-chart ranks and recorded starting positions without guessing from usage."""
import csv
import datetime as dt
import gzip
import io
import urllib.request
from collections import defaultdict


def nfl_depth(roster, season, archive=None):
    url = f"https://github.com/nflverse/nflverse-data/releases/download/depth_charts/depth_charts_{season}.csv.gz"
    with (open(archive, 'rb') if archive else urllib.request.urlopen(url, timeout=90)) as raw:
        with io.TextIOWrapper(gzip.GzipFile(fileobj=raw), encoding="utf-8-sig") as f:
            latest = ""
            snapshot = []
            for row in csv.DictReader(f):
                if row["dt"] > latest:
                    latest = row["dt"]
                    snapshot.clear()
                if row["dt"] == latest:
                    snapshot.append(row)
    stamp = dt.datetime.fromisoformat(latest.replace("Z","+00:00"))
    age = dt.datetime.fromisoformat(roster["retrieved_at"]) - stamp
    if not dt.timedelta(days=-1) < age < dt.timedelta(days=8):
        return
    lookup = {(p["last_recorded_team"], p["id"]): p for p in roster["players"] if p["confirmed"] and p["id"]}
    units = {"3WR 1TE":"Offense","Base 4-3 D":"Defense","Base 3-4 D":"Defense","Special Teams":"Special"}
    for row in snapshot:
        player = lookup.get((row["team"],row["gsis_id"]))
        unit = units.get(row["pos_grp"])
        if not player or not unit or not row["pos_rank"].isdigit():
            continue
        pos, rank = row["pos_abb"], int(row["pos_rank"])
        if not pos or rank < 1:
            continue
        entry = [unit,pos,rank]
        roles = player.setdefault("depth", [])
        if entry not in roles:
            roles.append(entry)
    roster["depthDate"] = latest[:10]


def nba_starts(index, starts):
    last = {}
    for p in index["players"]:
        team = p["last_recorded_team"]
        last[team] = max(last.get(team, ""), p["last_date"])
    teams = defaultdict(list)
    for p in index["players"]:
        team = p["last_recorded_team"]
        if last[team] != p["last_date"]:
            continue
        pos = starts.get((team,p["last_date"],p["id"]))
        if pos in ("PG","SG","SF","PF","C","F","G"):
            teams[team].append((p,pos))
    for group in teams.values():
        if len(group) == 5:
            for player, pos in group:
                player["started"] = pos
