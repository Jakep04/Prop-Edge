const { test, expect } = require("@playwright/test");
const { execFileSync } = require("node:child_process");
test("public coverage excludes expired, future, started, out-of-slate and duplicate quotes", () => {
  const output = execFileSync(
    "python3",
    [
      "-c",
      `
import runpy
from datetime import datetime
Quotes=runpy.run_path("scripts/check-coverage.py")["Quotes"]
parser=Quotes("NBA",{("2026-12-16","Away","Home")},datetime.fromisoformat("2026-12-16T23:00:00Z"))
def card(team,start):
 return f'<section data-league="NBA" data-date="2026-12-16" data-away="Away" data-home="{team}" data-start="{start}">'
def quote(player,update,expiry):
 return f'<option data-player="{player}" data-updated="2026-12-16T{update}:00Z" data-expires="2026-12-16T{expiry}:00Z"></option>'
for team,start in [("Other","2026-12-17T00:15:00Z"),("Home","2026-12-16T23:00:00Z")]:
 parser.feed(card(team,start)+quote("wrong","22:55","23:10")+"</section>")
parser.feed(card("Home","2026-12-17T00:15:00Z"))
parser.feed(quote("old","22:45","23:00")+quote("future","23:01","23:05")+quote("long","22:55","23:15"))
parser.feed(quote("ok","22:55","23:10")*2+"</section>")
parser.close()
print(len(parser.covered),sorted(parser.players))
`,
    ],
    { encoding: "utf8" },
  );
  expect(output.trim()).toBe("1 ['ok']");
});
