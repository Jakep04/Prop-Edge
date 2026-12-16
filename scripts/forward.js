// One frozen next-record prediction per player and market. Never backfill from a later snapshot.
const fs = require("node:fs");
const { backtest } = require("../research");
const { eachMarket } = require("./validate");
function advance(entry, records, issuedDay, start) {
  const [latest] = records;
  if (!latest) return;
  if (entry.pending) {
    const next = records.filter(([day]) => day > entry.pending.after).at(-1);
    if (!next) return;
    const p = entry.pending;
    if (
      next[0] > p.issuedDay &&
      next[0] < issuedDay &&
      Number.isFinite(next[1])
    ) {
      entry.completed.push({ ...p, date: next[0], actual: next[1] });
    } else if (next[0] >= issuedDay) return;
    else entry.excluded++;
    delete entry.pending;
  }
  if (latest[0] < start || latest[0] >= issuedDay) return;
  const result = backtest(records.map((r) => r[1]));
  if (result && result.mae < result.benchmark) {
    entry.pending = {
      issuedDay,
      after: latest[0],
      estimate: result.estimate,
      previous: latest[1],
    };
  }
}
module.exports = { advance };
if (require.main === module) {
  const path = "data/forward.json";
  const ledger = fs.existsSync(path) ? JSON.parse(fs.readFileSync(path)) : {};
  const day = new Date().toISOString().slice(0, 10);
  eachMarket((id, market, records, start) => {
    const key = market + "/" + id;
    const entry = ledger[key] || { completed: [], excluded: 0 };
    advance(entry, records, day, start);
    if (entry.pending || entry.completed.length || entry.excluded)
      ledger[key] = entry;
  });
  fs.writeFileSync(path, JSON.stringify(ledger));
  const summary = {};
  for (const [key, e] of Object.entries(ledger)) {
    const k = key.split("/")[0];
    const row = (summary[k] ??= {
      pending: 0,
      n: 0,
      error: 0,
      benchmark: 0,
      excluded: 0,
    });
    if (e.pending) row.pending++;
    row.excluded += e.excluded;
    for (const f of e.completed) {
      row.n++;
      row.error += Math.abs(f.estimate - f.actual);
      row.benchmark += Math.abs(f.previous - f.actual);
    }
  }
  console.log(summary);
  fs.writeFileSync("data/performance.json", JSON.stringify({ day, summary }));
}
