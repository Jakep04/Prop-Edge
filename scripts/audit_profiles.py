from pathlib import Path
from statistics import mean
import json


def read(path):
    return json.loads(Path("data/" + path + ".json").read_text())


index = read("nfl/profiles/index")
context = read("nfl/context")
roster = read("nfl/roster")
assert index["retrieved_at"] == context["retrieved_at"] == roster["retrieved_at"]
checks = 0
rows = 0
for p in index["players"]:
    d = read("nfl/profiles/" + p["id"])
    assert d["id"] == p["id"] and d["retrieved_at"] == index["retrieved_at"]
    games = [g for g in d["games"] if g["season_type"] == "REG"]
    rows += len(games)
    for k, windows in d["regular_season_summaries"].items():
        for n, s in windows.items():
            assert abs(mean(g["stats"][k] for g in games[: int(n)]) - s["mean"]) < 1e-8
            checks += 1
print(len(index["players"]), rows, checks)
nba = read("nba/index")
count = 0
for p in nba["players"]:
    logs = read("nba/" + p["id"])
    assert len(logs) == p["records"] and logs == sorted(logs, reverse=True)
    assert len(set(g[0] for g in logs)) == len(logs)
    for g in logs:
        assert len(g) == len(nba["keys"]) + 4
        assert g[4] == 2 * g[13] + g[7] + g[16] and g[5] == g[11] + g[12]
        count += 1
print(len(nba["players"]), count)
