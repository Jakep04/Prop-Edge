import { DurableObject } from "cloudflare:workers";
import { refresh, route, select } from "./service.mjs";

export class Board extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS cache (k TEXT PRIMARY KEY,v TEXT NOT NULL)",
    );
  }
  read(k) {
    const row = this.sql.exec("SELECT v FROM cache WHERE k=?", k).toArray()[0];
    return row && JSON.parse(row.v);
  }
  write(k, v) {
    this.sql.exec(
      "INSERT OR REPLACE INTO cache VALUES(?,?)",
      k,
      JSON.stringify(v),
    );
  }
  budget() {
    return this.read("quota");
  }
  reserve(budget) {
    this.write("quota", budget);
  }
  publish(league, at, games) {
    this.ctx.storage.transactionSync(() => {
      const old = this.read(league);
      if (old?.at >= at) return;
      const index = [];
      for (const [i, game] of games.entries()) {
        const k = league + i;
        this.write(k, game);
        index.push(Object.keys(game.players));
      }
      for (let i = index.length; i < (old?.index.length || 0); i++)
        this.sql.exec("DELETE FROM cache WHERE k=?", league + i);
      this.write(league, { at, index });
    });
  }
  lookup(league, id) {
    const info = this.read(league);
    if (!info) return select(null);
    const games = info.index.flatMap((ids, i) =>
      !id || ids.includes(id) ? [this.read(league + i)] : [],
    );
    return select({ at: info.at, games }, id);
  }
  async tick() {
    await refresh(this, this.env.PROPLINE_API_KEY);
  }
}
export default {
  fetch: route,
  async scheduled(controller, env) {
    await env.BOARD.get(env.BOARD.idFromName("shared-v1")).tick();
  },
};
