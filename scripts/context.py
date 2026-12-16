"""Build supplemental NFL history and team context for the published index."""
import csv, gzip, io, json, pathlib, urllib.request
from collections import defaultdict, Counter
from collect_nfl import BASE, SCHEDULE, csv_source, schedule, validate_stats

root = pathlib.Path("data/nfl")
index = json.loads((root/"profiles/index.json").read_text())
year = index["season"]
markets = "attempts completions passing_yards passing_tds passing_interceptions carries rushing_yards rushing_tds targets receptions receiving_yards receiving_tds".split()
previous = schedule(year-1)
history = defaultdict(list)
seen = set()
for r in csv_source(BASE+f"stats_player_week_{year-1}.csv"):
    if r["season_type"] != "REG": continue
    pid, team, opp = r["player_id"], r["team"], r["opponent_team"]
    game = previous[int(r["week"]), "REG", team, opp]
    if not pid.startswith("00-"): continue
    assert game["game_id"] == r["game_id"] and (pid,game["date"]) not in seen
    seen.add((pid,game["date"]))
    stats = {k:int(r[k]) for k in markets if r[k] not in ("","NA")}
    validate_stats({k:float(v) for k,v in stats.items()})
    history[pid].append([game["date"],team,opp,game["venue_side"],*[stats.get(k) for k in markets]])

games = schedule(year)
defense = defaultdict(list)
completed = set()
for r in csv_source(BASE.replace("stats_player","stats_team")+f"stats_team_week_{year}.csv"):
    if r["season_type"] != "REG": continue
    key = (int(r["week"]), "REG", r["team"], r["opponent_team"])
    assert key not in completed and games[key]["game_id"] == r["game_id"]
    completed.add(key)
    defense[key[-1]].append([int(r["passing_yards"]),int(r["rushing_yards"])])
assert completed == {k for k in games if k[1]=="REG"} and len(defense)==32

url = BASE.replace("stats_player","pbp")+f"play_by_play_{year}.csv.gz"
counts = defaultdict(Counter)
with urllib.request.urlopen(url,timeout=90) as response:
    for p in csv.DictReader(io.TextIOWrapper(gzip.GzipFile(fileobj=response))):
        if p["season_type"]!="REG" or p["play_type"] not in ("run","pass") or p["two_point_attempt"]!="0": continue
        for i,role in enumerate(("rusher","receiver")):
            pid = p[role+"_player_id"]
            if not pid.startswith("00-"): continue
            c = counts[p["game_id"],p["posteam"],pid]
            c[i]+=1
            if p["yardline_100"] not in ("","NA") and 0<int(p["yardline_100"])<=20:
                c[i+2]+=1
            elif p["yardline_100"] in ("","NA"): c[i+4]+=1

red = {}
for player in index["players"]:
    pid = player["id"]
    profile = json.loads((root/f"profiles/{pid}.json").read_text())
    assert profile["retrieved_at"] == index["retrieved_at"]
    for g in profile["games"]:
        c = counts.get((g["game_id"],g["team"],pid))
        if not c: continue
        values = [c[i+2] if c[i] and not c[i+4] and c[i]==g["stats"].get(k) else None
                  for i,k in enumerate(("carries","targets"))]
        if values != [None,None]: red.setdefault(pid,{})[g["date"]]=values
assert red and len(history)>500
fixtures = [[r["gameday"],r["away_team"],r["home_team"]] for r in csv_source(SCHEDULE)
            if r["season"]==str(year) and r["game_type"]=="REG"]
assert len(fixtures)==len(set(map(tuple,fixtures)))==272
data = dict(retrieved_at=index["retrieved_at"],markets=markets,history=history,red=red,defense=defense,fixtures=sorted(fixtures))
(root/"context.json").write_text(json.dumps(data,separators=(",",":"),allow_nan=False))
print(len(history),len(red),len(completed))
