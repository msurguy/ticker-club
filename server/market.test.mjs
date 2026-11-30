import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { market } from "./market.mjs";
test("Finnhub service shares concurrent fetches and stores timestamped quote history", async (t) => {
  const db = new DatabaseSync(":memory:");
  db.exec(
    "CREATE TABLE quotes(symbol TEXT PRIMARY KEY,price REAL,previous REAL,at INTEGER,fetched INTEGER); CREATE TABLE history(symbol TEXT,at INTEGER,price REAL,PRIMARY KEY(symbol,at))",
  );
  const old = process.env.FINNHUB_API_KEY;
  process.env.FINNHUB_API_KEY = "test-only";
  t.after(() => {
    if (old === undefined) delete process.env.FINNHUB_API_KEY;
    else process.env.FINNHUB_API_KEY = old;
    db.close();
  });
  const socket = globalThis.WebSocket;
  globalThis.WebSocket = class {};
  t.after(() => {
    globalThis.WebSocket = socket;
  });
  const fetched = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ c: 100, pc: 95, t: Math.floor(Date.now() / 1000) }),
  );
  const feed = market(db);
  const [a, b] = await Promise.all([feed.quote("AAPL"), feed.quote("AAPL")]);
  assert.equal(a.price, 100);
  assert.equal(b.previous, 95);
  await feed.quote("AAPL");
  assert.equal(fetched.mock.callCount(), 1);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM history").get().n, 1);
});

test("extended prices use the provider's early-close session boundaries", async () => {
  const { extendedPrice } = await import("./extended.mjs");
  const payload = {
    chart: {
      result: [
        {
          meta: {
            symbol: "AAPL",
            currency: "USD",
            currentTradingPeriod: {
              pre: { start: 1, end: 5 },
              post: { start: 10, end: 20 },
            },
          },
          timestamp: [3, 7, 11, 15, 22],
          indicators: { quote: [{ close: [95, 100, 105, null, 120] }] },
        },
      ],
    },
  };
  assert.deepEqual(extendedPrice(payload, "AAPL", 30000), {
    at: 11000,
    price: 105,
    provider: "Yahoo Finance · After-hours",
  });
  assert.equal(extendedPrice(payload, "AAPL", 6000).price, 95);
  assert.equal(extendedPrice(payload, "TSLA", 30000), null);
});
