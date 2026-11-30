import { fetchExtended } from "./extended.mjs";
import { starterStocks, bySymbol } from "./catalog.mjs";
export function market(db) {
  const key = process.env.FINNHUB_API_KEY,
    pending = new Map(),
    calls = [];
  const sample = !key && process.env.SAMPLE_PRICES === "1";
  const latest = sample
    ? // Every account reads the bundled sample prices instead of a feed.
      (s) => {
        const row = bySymbol.get(s);
        return row?.price > 0
          ? {
              symbol: s,
              price: row.price,
              previous: row.price / (1 + (row.change || 0) / 100),
              at: Date.now(),
              fetched: Date.now(),
              provider: "Sample prices",
            }
          : undefined;
      }
    : (s) => db.prepare("SELECT * FROM quotes WHERE symbol=?").get(s);
  if (
    !db
      .prepare("PRAGMA table_info(quotes)")
      .all()
      .some((c) => c.name === "provider")
  ) {
    db.exec(
      "ALTER TABLE quotes ADD COLUMN provider TEXT NOT NULL DEFAULT 'Finnhub'",
    );
  }
  const save = db.prepare(
    "INSERT OR REPLACE INTO quotes(symbol,price,previous,at,fetched,provider) VALUES(?,?,?,?,?,?)",
  );
  const record = db.prepare("INSERT OR REPLACE INTO history VALUES(?,?,?)");
  function write(
    symbol,
    price,
    previous,
    at,
    fetched = Date.now(),
    provider = "Finnhub",
  ) {
    const old = latest(symbol);
    if (
      !Number.isFinite(at) ||
      at <= 0 ||
      at > Date.now() ||
      old?.at > at ||
      !Number.isFinite(price) ||
      price <= 0
    )
      return;
    save.run(
      symbol,
      price,
      previous || old?.previous || price,
      at,
      fetched,
      provider,
    );
    record.run(symbol, Math.floor(at / 60000) * 60000, price);
  }
  async function refresh(s) {
    const old = latest(s);
    if (!key || old?.fetched > Date.now() - 60000) return old;
    while (calls.length && calls[0] < Date.now() - 60000) calls.shift();
    if (calls.length >= 50) return old;
    calls.push(Date.now());
    try {
      const r = await fetch("https://finnhub.io/api/v1/quote?symbol=" + s, {
        headers: { "X-Finnhub-Token": key },
        signal: AbortSignal.timeout(4500),
      });
      if (r.ok) {
        const q = await r.json();
        if (q.t && q.pc > 0) {
          if (latest(s)?.at > q.t * 1000)
            db.prepare("UPDATE quotes SET fetched=? WHERE symbol=?").run(
              Date.now(),
              s,
            );
          else write(s, q.c, q.pc, q.t * 1000);
        }
      }
    } catch {}
    return latest(s);
  }
  function quote(s) {
    if (!pending.has(s))
      pending.set(
        s,
        refresh(s).finally(() => pending.delete(s)),
      );
    return pending.get(s);
  }
  if (key) {
    const connect = () => {
      const ws = new WebSocket(
        "wss://ws.finnhub.io?token=" + encodeURIComponent(key),
      );
      ws.onopen = () =>
        starterStocks.forEach((s) =>
          ws.send(JSON.stringify({ type: "subscribe", symbol: s.symbol })),
        );
      ws.onmessage = (e) => {
        try {
          for (const t of JSON.parse(e.data).data || []) {
            const q = latest(t.s);
            if (q && t.p > 0) write(t.s, t.p, q.previous, t.t, q.fetched);
          }
        } catch {}
      };
      ws.onclose = () => setTimeout(connect, 30000).unref();
      ws.onerror = () => ws.close();
    };
    connect();
  }
  const checked = new Map(),
    extendedRequests = new Map();
  async function tradingQuote(symbol) {
    const base = await quote(symbol);
    if (!key || !base) return base;
    if (extendedRequests.has(symbol)) return extendedRequests.get(symbol);
    if (checked.get(symbol) > Date.now() - 60000) return latest(symbol);
    checked.set(symbol, Date.now());
    const request = fetchExtended(symbol)
      .then((extra) => {
        const current = latest(symbol);
        if (extra && extra.at > current.at)
          write(
            symbol,
            extra.price,
            current.previous,
            extra.at,
            current.fetched,
            extra.provider,
          );
      })
      .catch(() => {})
      .then(() => latest(symbol))
      .finally(() => extendedRequests.delete(symbol));
    extendedRequests.set(symbol, request);
    return request;
  }
  return { quote, latest, tradingQuote };
}
