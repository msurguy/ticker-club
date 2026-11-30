// Yahoo supplies session boundaries for the chart date, including shortened sessions.
export function extendedPrice(payload, symbol, now = Date.now()) {
  const chart = payload?.chart?.result?.[0];
  const periods = chart?.meta?.currentTradingPeriod;
  if (!periods || chart.meta.symbol !== symbol || chart.meta.currency !== "USD")
    return null;
  const times = chart.timestamp || [];
  const closes = chart.indicators?.quote?.[0]?.close || [];
  for (let i = times.length - 1; i >= 0; i--) {
    const t = times[i],
      price = closes[i];
    if (
      !Number.isFinite(t) ||
      t * 1000 > now ||
      !Number.isFinite(price) ||
      price <= 0
    )
      continue;
    for (const [key, label] of [
      ["post", "After-hours"],
      ["pre", "Premarket"],
    ]) {
      if (t >= periods[key]?.start && t < periods[key]?.end) {
        return { at: t * 1000, price, provider: "Yahoo Finance · " + label };
      }
    }
  }
  return null;
}
export async function fetchExtended(symbol) {
  const ticker = symbol.replace(".", "-");
  const url =
    "https://query1.finance.yahoo.com/v8/finance/chart/" +
    encodeURIComponent(ticker) +
    "?interval=1m&range=1d&includePrePost=true";
  const response = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
    signal: AbortSignal.timeout(3500),
  });
  return response.ok ? extendedPrice(await response.json(), ticker) : null;
}
