"""Published Eastern wall times, keyed by exact schedule date and both teams."""
import re


def clock(value):
    return value if re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", value or "") else None


def nfl_times(rows):
    rows = list(rows)
    # Week 18 starts as one placeholder Sunday slot until the NFL assigns windows.
    last = {(r["gameday"], r["gametime"]) for r in rows if r["week"] == "18"}
    return {(r["gameday"], r["away_team"], r["home_team"]):
            None if r["week"] == "18" and len(last) == 1 else clock(r["gametime"])
            for r in rows}


def nba_time(row):
    stamp = row["gameDateTimeEst"]
    value = clock(stamp[11:16])
    return None if value == "00:00" else value
