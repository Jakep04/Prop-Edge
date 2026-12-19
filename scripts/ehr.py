"""Offline research only. No quote ingestion, public probabilities or client scoring."""
import argparse
from collections import defaultdict
from datetime import date, datetime, timezone
import json
import math
import os
from pathlib import Path

for var in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[var] = "1"
import numpy as np
from scipy.special import ndtr
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from ehr_data import DATA, MARKETS, histories, numeric, read

USE = dict(passing_yards="attempts", rushing_yards="carries",
           receiving_yards="targets", receptions="targets", points="field_goal_attempts",
           threes="three_attempts")


def features(past, day, venue, market):
    """Use only appearances before day. The research cutoff is not a book line."""
    if len(past) < 10 or venue not in ("home", "away", "neutral"):
        return
    last = past[-10:]
    if any(g[0] >= day for g in last):
        raise ValueError("Future record")
    values = [g[4].get(market) for g in last]
    volume = [g[4].get(USE.get(market, market)) for g in last]
    if not all(map(numeric, values + volume)) or sum(v > 0 for v in volume) < 5:
        return
    # Integer counts. Use the half step above the lower middle recorded value.
    cut = sorted(values)[4] + 0.5
    mean = sum(values) / 10
    sd = math.sqrt(sum((v - mean)**2 for v in values) / 9)
    change = (sum(volume[5:]) - sum(volume[:5])) / 5
    gap = (date.fromisoformat(day) - date.fromisoformat(last[-1][0])).days
    frequency = (sum(v > cut for v in values) + 1) / 12
    normal = ndtr((mean - cut) / sd) if sd else frequency
    return cut, [mean - cut, sd, change, math.log(gap), int(venue == "home"),
                 int(venue == "neutral")], frequency, normal


def metrics(y, p):
    p = np.clip(p, 1e-8, 1-1e-8)
    bins = []
    for b in range(10):
        mask = (p * 10).astype(int) == b
        if mask.any():
            bins.append([b, int(mask.sum()), float(p[mask].mean()), float(y[mask].mean())])
    return dict(n=len(y), brier=float(np.mean((y-p)**2)),
                log_loss=float(-np.mean(y*np.log(p)+(1-y)*np.log1p(-p))),
                calibration=bins, ece=sum(n*abs(a-b) for _, n, a, b in bins)/len(y))


def paired_interval(y, p, base, days):
    # Resample whole dates, keeping simultaneous outcomes together.
    _, ids = np.unique(days, return_inverse=True)
    counts = np.bincount(ids)
    if len(counts) < 2:
        return None
    sums = np.bincount(ids, weights=(y-p)**2-(y-base)**2)
    draw = np.random.default_rng(41).integers(len(counts), size=(1000, len(counts)))
    return np.quantile(sums[draw].sum(1)/counts[draw].sum(1), [.025,.975]).tolist()


def fit(league, market, year, players):
    rows = []
    for pid, games in players.items():
        for i, (day, _, _, venue, stats) in enumerate(games):
            if not numeric(stats.get(market)):
                continue
            sample = features(games[:i], day, venue, market)
            if sample:
                cut, x, freq, normal = sample
                rows.append((day, pid, x, freq, normal, int(stats[market] > cut)))
    if not rows:
        return None, None
    days, ids, x, freq, normal, y = map(np.asarray, zip(*sorted(rows)))
    start, test = (("09-01","11-01") if league == "nfl" else ("10-01","11-21"))
    train = days < f"{year}-{start}"
    held = days >= f"{year}-{test}"
    val = ~(train | held)
    if any(len(set(y[m])) < 2 for m in (train, val, held)):
        return None, None
    estimators = {
        "logistic": make_pipeline(StandardScaler(), LogisticRegression(C=1, max_iter=500)),
        "boost": HistGradientBoostingClassifier(max_leaf_nodes=7, max_iter=50,
                    l2_regularization=1, early_stopping=False, random_state=41)
    }
    for model in estimators.values():
        model.fit(x[train], y[train])

    def predict(data, empirical, gaussian):
        return {"frequency": empirical, "normal": gaussian,
                **{k: model.predict_proba(data)[:,1] for k,model in estimators.items()}}

    validation = {k: metrics(y[val], v) for k,v in predict(x[val],freq[val],normal[val]).items()}
    choice = min(validation, key=lambda k: validation[k]["brier"])
    predictions = predict(x[held],freq[held],normal[held])
    results = {k: metrics(y[held], v) for k,v in predictions.items()}
    report = dict(train=int(train.sum()), validation=validation, test=results,
                  test_players=len(set(ids[held])), test_dates=len(set(days[held])),
                  first_test=min(days[held]), last_test=max(days[held]), chosen=choice,
                  delta_ci=paired_interval(y[held], predictions[choice],freq[held],days[held]))

    def forecast(sample):
        cut, features_, f, n = sample
        return cut, float(np.clip(predict([features_],[f],[n])[choice][0],1e-8,1-1e-8)), f
    return report, forecast


def freeze(league, market, players, forecast, name, now):
    board = read(league + "/board")
    roster = read("nfl/roster" if league == "nfl" else "nba/index")
    latest = {p["id"]: p["last_recorded_team"] for p in roster["players"] if p.get("id")}
    for pid, games in players.items():
        if not games or games[-1][0] >= now:
            continue
        team = games[-1][1]
        if latest.get(pid) != team:
            continue
        fixture = next((g for g in board if g[0] >= now and team in g[1:3]), None)
        if not fixture or fixture[0] == now or not fixture[5] or fixture[3:5] != [None,None]:
            continue
        day, away, home = fixture[:3]
        sample = features(games, day, "home" if team == home else "away", market)
        if not sample:
            continue
        cut, p, base = forecast(sample)
        yield dict(league=league, market=market, player=pid, day=day, team=team,
                   opponent=home if team==away else away, side="Over", line=cut,
                   model=name, prediction=p, baseline=base, through=games[-1][0])


def settle(row, games, issued, now):
    if not row["through"] < issued < row["day"]:
        raise ValueError("Invalid issue window")
    if row["day"] >= now:
        return "pending"
    matches = [g for g in games if g[:3] == (row["day"], row["team"], row["opponent"])]
    if len(matches) != 1 or not numeric(matches[0][4].get(row["market"])):
        return "unresolved"
    value = matches[0][4][row["market"]]
    if value == row["line"]:
        return "push"
    return int(value > row["line"])


def score(doc, now):
    history = {l: histories(l)[1] for l in MARKETS}
    results = defaultdict(list)
    seen = set()
    for r in doc["predictions"]:
        identity = tuple(r[k] for k in ("league","day","team","opponent","player","market","side","line"))
        if identity in seen or r["side"] != "Over":
            raise ValueError("Invalid forecast")
        seen.add(identity)
        actual = settle(r, history[r["league"]].get(r["player"], []), doc["issued"][:10], now)
        results[r["league"]+"/"+r["market"]].append((actual,r["prediction"],r["baseline"]))
    summary = {}
    for k, rows in results.items():
        resolved = [r for r in rows if type(r[0]) is int]
        summary[k] = {s: sum(r[0]==s for r in rows) for s in ("unresolved","pending","push")}
        if resolved:
            y,p,b = map(np.asarray,zip(*resolved))
            summary[k].update(model=metrics(y,p), frequency=metrics(y,b))
    return summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--freeze",type=Path)
    group.add_argument("--score",type=Path)
    args = parser.parse_args()
    issued = datetime.now(timezone.utc).isoformat()
    if args.score:
        print(json.dumps(score(json.loads(args.score.read_text()), issued[:10]), indent=2))
    else:
        report, forecasts = {}, []
        for league, markets in MARKETS.items():
            year, players = histories(league)
            if any(games and games[-1][0] >= issued[:10] for games in players.values()):
                raise ValueError("Research requires a snapshot through yesterday or earlier")
            for market in markets:
                result, forecast = fit(league,market,year,players)
                report[league+"/"+market] = result
                if args.freeze and result:
                    forecasts.extend(freeze(league,market,players,forecast,result["chosen"],issued[:10]))
        if args.freeze:
            if args.freeze.resolve().is_relative_to(DATA.parent):
                raise ValueError("Private research file must stay outside the repository")
            if datetime.now(timezone.utc).isoformat()[:10] != issued[:10]:
                raise ValueError("Rerun after midnight")
            fd = os.open(args.freeze, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
            with os.fdopen(fd,"w") as f:
                json.dump(dict(issued=issued,predictions=forecasts),f)
        print(json.dumps(report,indent=2))
