import json, pathlib, statistics, math
def build(source, dest):
    data=json.loads(source.read_text())
    dest.mkdir(parents=True,exist_ok=True)
    index=[]
    for p in data["players"]:
        games=sorted(p["games"],key=lambda g:g["date"],reverse=True)
        if not games: continue
        regular=[g for g in games if g["season_type"]=="REG"]
        metrics=sorted({k for g in regular for k in g["stats"]})
        summaries={}
        for k in metrics:
            windows={}
            for n in (5,10,20,len(regular)):
                if n<1 or n>len(regular): continue
                sample=regular[:n]
                if any(k not in g["stats"] for g in sample): continue
                v=[g["stats"][k] for g in sample]
                if not all(math.isfinite(x) for x in v): raise ValueError("Invalid statistic")
                windows[str(n)]={"count":n,"mean":statistics.mean(v),"median":statistics.median(v),"min":min(v),"max":max(v),"sd":statistics.pstdev(v)}
            if windows: summaries[k]=windows
        index.append({"id":p["id"],"name":p["name"],"last_recorded_team":games[0]["team"]})
        profile={**p,"games":games,"regular_season_summaries":summaries,"season":data["season"],"source":data["source"],"schedule_source":data["schedule_source"],"retrieved_at":data["retrieved_at"],"attribution":data["attribution"]}
        (dest/(p["id"]+".json")).write_text(json.dumps(profile,allow_nan=False,separators=(",",":")))
    (dest/"index.json").write_text(json.dumps({"season":data["season"],"retrieved_at":data["retrieved_at"],"players":sorted(index,key=lambda p:p["name"].casefold())},allow_nan=False,separators=(",",":")))
    print("Built",len(index),"profiles")
if __name__=="__main__":
    build(pathlib.Path("data/nfl/weekly.json"),pathlib.Path("data/nfl/profiles"))
