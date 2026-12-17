// Counts only. Never print URLs, headers, provider bodies or exceptions.
import { oddsURL, sports, markets } from "../worker/catalog.mjs";
const key=process.env.PROPLINE_API_KEY;
if(!key){console.error("Missing PropLine secret"); process.exit(1);}
for(const league of Object.keys(sports)){
  try {
    const r=await fetch(oddsURL(league),{headers:{"X-API-Key":key},redirect:"error",signal:AbortSignal.timeout(20000)});
    const limit=Number(r.headers.get("x-daily-limit")),remaining=Number(r.headers.get("x-daily-remaining"));
    console.log({league,status:r.status,limit,remaining});
    if(!r.ok||limit!==1000||remaining<100) throw Error();
    const raw=await r.arrayBuffer();
    const events=JSON.parse(new TextDecoder().decode(raw));
    if(!Array.isArray(events)||events.some(e=>e.sport_key!==sports[league]||!Array.isArray(e.bookmakers))) throw Error();
    const rows=events.flatMap(e=>e.bookmakers.flatMap(b=>b.markets));
    const categories=Object.keys(markets[league]).filter(k=>rows.some(m=>m.key==="player_"+k));
    console.log({league,bytes:raw.byteLength,games:events.length,categories,alternates:rows.filter(m=>m.line_type==="alternate").length});
  } catch {console.error("No verified results for "+league);process.exitCode=1;break;}
}
