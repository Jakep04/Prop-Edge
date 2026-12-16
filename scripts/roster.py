from collect_nfl import csv_source, BASE
import json, pathlib

path = pathlib.Path("data/nfl")
index = json.loads((path/"profiles/index.json").read_text())
url = BASE.replace("stats_player","rosters")+f'roster_{index["season"]}.csv'
players = []
seen = set()
for r in csv_source(url):
    pid = r["gsis_id"]
    assert r["full_name"] and r["team"] and (not pid or pid not in seen)
    seen.add(pid)
    players.append(dict(id=pid,name=r["full_name"],last_recorded_team=r["team"],
                        position=r["position"],status=r["status"],week=int(r["week"])))
assert len(players)>1600 and len(set(p["last_recorded_team"] for p in players))==32
context=json.loads((path/"context.json").read_text())
assert context["retrieved_at"]==index["retrieved_at"]
for player in players:
    player["previous"]=player["id"] in context["history"]
(path/"roster.json").write_text(json.dumps(dict(retrieved_at=index["retrieved_at"],players=players),separators=(",",":")))
from collect_nfl import SCHEDULE
fixtures=[]
for r in csv_source(SCHEDULE):
    if r["season"]!=str(index["season"]) or r["game_type"]!="REG": continue
    scores=[r[s+"_score"] for s in ("away","home")]
    fixtures.append([r["gameday"],r["away_team"],r["home_team"],*([int(x) for x in scores] if all(x.isdigit() for x in scores) else [None,None])])
assert len(fixtures)==272
(path/"board.json").write_text(json.dumps(sorted(fixtures),separators=(",",":")))
