// Only read account metadata for this exact Worker. Never print bindings or API responses.
const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account } =
  process.env;
if (!token || !account) {
  console.log("Cloudflare deployment credentials unavailable");
  process.exit(process.argv.includes("--required") ? 1 : 0);
}
try {
  if (!/^[a-f0-9]{32}$/.test(account)) throw Error();
  async function get(path) {
    const res = await fetch(
      "https://api.cloudflare.com/client/v4/accounts/" +
        account +
        "/workers/" +
        path,
      {
        redirect: "error",
        signal: AbortSignal.timeout(10000),
        headers: { Authorization: "Bearer " + token },
      },
    );
    if (!res.ok) throw Error();
    return (await res.json()).result;
  }
  const worker = "scripts/propedge-api/";
  const settings = await get(worker + "settings");
  const { subdomain } = await get("subdomain");
  if (!/^[a-z0-9-]+$/.test(subdomain)) throw Error();
  console.log("Workers host: propedge-api." + subdomain + ".workers.dev");
  const found = settings.bindings.some(
    (b) => b.name === "PROPLINE_API_KEY" && b.type === "secret_text",
  );
  console.log("PropLine secret configured", found);
  const other = settings.bindings.some(
    (b) => !["PROPLINE_API_KEY", "BOARD", "LIMITER"].includes(b.name),
  );
  const crons = await get(worker + "schedules");
  if (
    !found ||
    other ||
    !Array.isArray(crons.schedules) ||
    crons.schedules.some((s) => s.cron !== "*/5 * * * *")
  )
    throw Error();
  console.log("Account preflight passed");
} catch {
  console.error("Worker access, settings or existing triggers need review");
  process.exitCode = 1;
}
