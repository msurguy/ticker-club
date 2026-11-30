import { readFile, writeFile, rename } from "node:fs/promises";
const source =
  "https://api.nasdaq.com/api/screener/stocks?tableonly=true&limit=10000&download=true";
const destination = new URL("../server/listings.json", import.meta.url);
const response = process.argv[2]
  ? JSON.parse(await readFile(process.argv[2], "utf8"))
  : await fetch(source, {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(30000),
    }).then((r) => {
      if (!r.ok) throw Error("Nasdaq returned " + r.status);
      return r.json();
    });
function numeric(v) {
  const n = parseFloat(String(v).replace(/[$,%]/g, ""));
  return Number.isFinite(n) ? n : null;
}
const stocks = [];
for (const row of response.data.rows) {
  const symbol = row.symbol.trim(),
    raw = row.name.trim(),
    price = numeric(row.lastsale);
  if (
    !/^[A-Z]{1,5}(\.[AB])?$/.test(symbol) ||
    !price ||
    price <= 0 ||
    /\b(warrants?|rights|units|preferred|depositary shares each|notes due|debentures)\b/i.test(
      raw,
    )
  )
    continue;
  const name = raw.replace(
    /\s+(?:common stock|ordinary shares)(?:\s*\(.*\))?$/i,
    "",
  );
  stocks.push({
    symbol,
    name,
    sector: row.sector || "Unclassified",
    industry: row.industry || null,
    country: row.country || null,
    marketCap: numeric(row.marketCap) || null,
    price,
    change: numeric(row.pctchange),
    volume: numeric(row.volume),
  });
}
if (
  stocks.length < 1000 ||
  new Set(stocks.map((s) => s.symbol)).size !== stocks.length
)
  throw Error("Unexpected listing data");
const tmp = new URL("./listings.tmp", destination);
await writeFile(
  tmp,
  JSON.stringify({ retrieved: new Date().toISOString(), stocks }),
);
await rename(tmp, destination);
console.log("Imported", stocks.length, "listings");
