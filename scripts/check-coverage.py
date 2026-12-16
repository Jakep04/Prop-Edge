"""Read only public PROP EDGE files. Count timestamp-valid snapshot coverage, not wagers."""

import json
from datetime import UTC, datetime, timedelta
from html.parser import HTMLParser
from urllib.request import urlopen
from zoneinfo import ZoneInfo

EAST = ZoneInfo("America/New_York")


class Quotes(HTMLParser):
    def __init__(self, league, games, now):
        super().__init__()
        self.league, self.games, self.now = league, games, now
        self.covered = set()
        self.players = set()
        self.active = None

    def handle_starttag(self, tag, attrs):
        data = dict(attrs)
        if tag == "section":
            self.active = None
            game = tuple(data.get("data-" + key) for key in ("date", "away", "home"))
            if game in self.games and data.get("data-league") == self.league:
                start = datetime.fromisoformat(data["data-start"])
                if (
                    start > self.now
                    and start.astimezone(EAST).date().isoformat() == game[0]
                ):
                    self.active = game
        if tag == "option" and self.active and data.get("data-player"):
            updated, expires = (
                datetime.fromisoformat(data["data-" + k])
                for k in ("updated", "expires")
            )
            if updated <= self.now < expires <= updated + timedelta(minutes=15):
                self.covered.add(self.active)
                self.players.add(data["data-player"])

    def handle_endtag(self, tag):
        if tag == "section":
            self.active = None


def fetch(path):
    with urlopen(
        "https://propedgeco.github.io/Prop-Edge/data/" + path, timeout=12
    ) as response:
        return response.read().decode("utf-8")


def report():
    now = datetime.now(UTC)
    day = now.astimezone(EAST).date().isoformat()
    print("### Public snapshot before refresh ·", now.strftime("%Y-%m-%d %H:%M UTC"))
    print(
        "Counts timestamp-valid cards across the full Eastern day, including games already played in the denominator. Browser checks can further reduce coverage.\n"
    )
    for league in ("nfl", "nba"):
        try:
            board = json.loads(fetch(league + "/board.json"))
            games = {tuple(row[:3]) for row in board if row[0] == day}
            if not games:
                print("-", league.upper(), "· No games listed")
                continue
            quotes = Quotes(league.upper(), games, now)
            quotes.feed(fetch(league + "-lines.html"))
            quotes.close()
            print(
                "-",
                league.upper(),
                f"· {len(quotes.covered)}/{len(games)} games · {len(quotes.players)} players with fresh quotes",
            )
        except (OSError, ValueError, KeyError, TypeError, IndexError):
            print("-", league.upper(), "· Snapshot check unavailable")


if __name__ == "__main__":
    report()
