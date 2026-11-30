import listings from "./listings.json" with { type: "json" };
export const starterStocks = [
  [
    "AAPL",
    "Apple",
    "Technology",
    213.49,
    1.24,
    "Makes iPhones, Macs, and other personal devices.",
  ],
  [
    "NVDA",
    "NVIDIA",
    "Technology",
    135.72,
    2.86,
    "Designs chips that power graphics and artificial intelligence.",
  ],
  [
    "DIS",
    "Disney",
    "Entertainment",
    109.84,
    -0.63,
    "Creates movies, streaming shows, and theme parks.",
  ],
  [
    "MSFT",
    "Microsoft",
    "Technology",
    449.78,
    0.92,
    "Builds software, cloud services, and Xbox consoles.",
  ],
  [
    "TSLA",
    "Tesla",
    "Automotive",
    248.5,
    -1.18,
    "Makes electric vehicles and energy storage systems.",
  ],
  [
    "GOOGL",
    "Alphabet",
    "Technology",
    178.35,
    0.74,
    "Runs Google Search, YouTube, and other online services.",
  ],
  [
    "AMZN",
    "Amazon",
    "Retail",
    203.16,
    1.35,
    "Operates online stores and cloud computing services.",
  ],
  [
    "SPOT",
    "Spotify",
    "Entertainment",
    582.14,
    0.58,
    "Connects listeners with music, podcasts, and audiobooks.",
  ],
  [
    "KO",
    "Coca-Cola",
    "Beverages",
    69.25,
    -0.32,
    "Makes soft drinks, juices, and other beverages.",
  ],
  [
    "NKE",
    "Nike",
    "Apparel",
    75.68,
    0.46,
    "Designs shoes, clothing, and sports equipment.",
  ],
].map(([symbol, name, sector, price, change, about]) => ({
  symbol,
  name,
  sector,
  price,
  change,
  about,
}));
const starterBySymbol = new Map(starterStocks.map((s) => [s.symbol, s]));
// Listing names arrive in legal form ("Home Depot Inc. (The)"). Kids know the
// company as "Home Depot", so trim share-type and legal-entity wording.
const SHARE_TYPES =
  /\s+(American Depositar?y Shares?|American Depository Shares?|Common Shares?|Common Stock( ADR)?|Ordinary Shares?|New York Registry Shares|Capital Stock|Subordinate Voting Shares|Sponsored ADR.*|ADR)$/i;
const ENTITY =
  /,?\s+(Inc\.?|Incorporated|Corp\.?|Corporation|Limited|Ltd\.?|plc\.?|PLC|p\.l\.c\.|N\.V\.|S\.A\.|Co\.|(?<!&\s)(?<!\band\s)Company)(?=\s+Class\s|$)/i;
export function friendlyName(name) {
  let n = name
    .replace(/\s*\(each\b.*$/i, "")
    .replace(/\s*\((The|Holding Company|Each [^)]*|[^)]*Ordinary Shares?|[^)]*Common Stock)\)/gi, "")
    .trim();
  for (let i = 0; i < 3 && SHARE_TYPES.test(n); i++)
    n = n.replace(SHARE_TYPES, "").trim();
  // "The Hershey Company" is "Hershey" on the wrapper.
  if (/^The\s.+\sCompany$/i.test(n)) n = n.replace(/^The\s+/i, "");
  n = n.replace(ENTITY, "").replace(/\s{2,}/g, " ").trim();
  return n || name;
}
const withoutClass = (n) => n.replace(/\s+Class\s+\S+$/, "");
const named = listings.stocks.map((s) => ({
  ...s,
  name: starterBySymbol.get(s.symbol)?.name ?? friendlyName(s.name),
}));
// "Airbnb Class A" is just "Airbnb" unless another class is also listed.
const classCount = new Map();
for (const s of named) {
  const base = withoutClass(s.name);
  classCount.set(base, (classCount.get(base) || 0) + 1);
}
export const catalog = named.map((s) => {
  const base = withoutClass(s.name);
  return classCount.get(base) === 1 ? { ...s, name: base } : s;
});
for (const s of starterStocks)
  if (!catalog.some((row) => row.symbol === s.symbol))
    catalog.push({ ...s, marketCap: null });
export const retrieved = listings.retrieved;
// "RETAIL: Building Materials" -> "building materials"
function plainIndustry(industry) {
  return industry
    .split(":")
    .pop()
    .trim()
    .split(/\s+/)
    .map((w) => (/^[A-Z.&/]{2,5}$/.test(w) ? w : w.toLowerCase()))
    .join(" ");
}
export const bySymbol = new Map(
  catalog.map((row) => {
    const starter = starterBySymbol.get(row.symbol);
    return [
      row.symbol,
      {
        ...row,
        price: starter?.price ?? row.price,
        change: starter?.change ?? row.change,
        about:
          starter?.about ??
          (row.industry
            ? row.name + " is in the " + plainIndustry(row.industry) + " business."
            : row.name + " is a company listed on a US stock exchange."),
      },
    ];
  }),
);
// Repeatable, fictional price history for the practice account.
export function sampleSeries(stock) {
  const shape = [
    0.78, 0.8, 0.794, 0.835, 0.81, 0.842, 0.85, 0.84, 0.874, 0.857, 0.883, 0.89,
    0.865, 0.874, 0.916, 0.91, 0.94, 0.929, 0.944, 0.935, 0.967, 0.953, 0.966,
    0.955, 0.98, 0.971, 0.995, 0.98, 1, 0.994, 1,
  ];
  const seed = stock.symbol.charCodeAt(0);
  return Array.from({ length: 181 }, (_, i) => {
    const k = i / 6,
      b = Math.floor(k),
      f = k - b;
    const wave =
      (Math.sin(i * 2.83 + seed) * 0.007 + Math.cos(i * 0.82) * 0.004) *
      Math.sin((Math.PI * i) / 180);
    return (
      Math.round(
        stock.price *
          100 *
          (shape[b] * (1 - f) + shape[Math.min(b + 1, 30)] * f + wave),
      ) / 100
    );
  });
}
