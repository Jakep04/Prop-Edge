from collect_nfl import csv_source, BASE
import json, pathlib

path = pathlib.Path("data/nfl")
index = json.loads((path / "profiles/index.json").read_text())
url = BASE.replace("stats_player", "rosters") + f"roster_{index['season']}.csv"
players = []
seen = set()
for r in csv_source(url):
    pid = r["gsis_id"]
    assert r["full_name"] and r["team"] and (not pid or pid not in seen)
    seen.add(pid)
    players.append(
        dict(
            id=pid,
            espnId=r["espn_id"] if (r.get("espn_id") or "").isdigit() else None,
            name=r["full_name"],
            last_recorded_team=r["team"],
            position=r["position"],
            bio=[r["height"],r["weight"],r["college"],r["jersey_number"],r["entry_year"],r["draft_number"]],
            status=r["status"],
            week=int(r["week"]),
        )
    )
assert len(players) > 1600 and len(set(p["last_recorded_team"] for p in players)) == 32
context = json.loads((path / "context.json").read_text())
assert context["retrieved_at"] == index["retrieved_at"]
weekly = csv_source(
    BASE.replace("stats_player", "weekly_rosters")
    + f"roster_weekly_{index['season']}.csv"
)
week = max(int(r["week"]) for r in weekly)
active = {
    (r["gsis_id"], r["team"])
    for r in weekly
    if int(r["week"]) == week and r["status"] == "ACT" and r["gsis_id"]
}
assert len({team for _, team in active}) == 32 and week == max(
    p["week"] for p in players
)
for player in players:
    player["confirmed"] = (
        player["week"] == week
        and player["status"] == "ACT"
        and (player["id"], player["last_recorded_team"]) in active
    )
    player["previous"] = player["id"] in context["history"]
from lineups import nfl_depth
roster = dict(week=week, retrieved_at=index["retrieved_at"], players=players)
try:
    nfl_depth(roster, index["season"])
except Exception as err:
    print("Optional depth chart unavailable:", type(err).__name__)
    for p in players:
        p.pop("depth", None)
(path / "roster.json").write_text(
    json.dumps(
        roster,
        separators=(",", ":"),
    )
)
from collect_nfl import SCHEDULE
from start_times import nfl_times

fixtures = []
rows = [r for r in csv_source(SCHEDULE)
        if r["season"] == str(index["season"]) and r["game_type"] == "REG"]
times = nfl_times(rows)
for r in rows:
    scores = [r[s + "_score"] for s in ("away", "home")]
    fixtures.append(
        [
            r["gameday"],
            r["away_team"],
            r["home_team"],
            *(
                [int(x) for x in scores]
                if all(x.isdigit() for x in scores)
                else [None, None]
            ),
            times[r["gameday"], r["away_team"], r["home_team"]],
        ]
    )
assert len(fixtures) == 272
(path / "board.json").write_text(json.dumps(sorted(fixtures), separators=(",", ":")))
