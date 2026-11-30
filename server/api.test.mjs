import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "ticker-club-test-"));
delete process.env.FINNHUB_API_KEY;
const { api } = await import("./api.mjs");
after(() => rmSync(process.env.DATA_DIR, { recursive: true, force: true }));
function client() {
  let cookie = "";
  return async (path, body) => {
    const req = Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []);
    Object.assign(req, {
      url: "/api/" + path,
      method: body ? "POST" : "GET",
      headers: { cookie },
    });
    let status, json;
    const res = {
      setHeader(k, v) {
        if (k === "Set-Cookie") cookie = v.split(";")[0];
      },
      writeHead(n) {
        status = n;
      },
      end(data) {
        json = JSON.parse(data);
      },
    };
    await api(req, res);
    return { status, ...json };
  };
}
test("paper orders update cash and holdings exactly once and reject invalid quantities", async () => {
  const c = client();
  await c("demo", {});
  const before = await c("state");
  const order = {
    side: "buy",
    symbol: "AAPL",
    qty: 2,
    price: 21349,
    request: "one",
  };
  assert.equal((await c("order", order)).status, 200);
  assert.equal((await c("order", order)).status, 200);
  const after = await c("state");
  assert.equal(after.cash, before.cash - 427.98);
  assert.equal(after.positions.find((p) => p.symbol === "AAPL").qty, 18);
  assert.equal(after.trades.length, before.trades.length + 1);
  assert.equal(
    (await c("order", { ...order, request: "two", qty: 1000 })).status,
    400,
  );
  assert.equal(
    (await c("order", { ...order, request: "three", side: "sell", qty: 19 }))
      .status,
    400,
  );
  assert.equal(
    (await c("order", { ...order, request: "four", side: "sell", qty: 18 }))
      .status,
    200,
  );
  assert.ok(!(await c("state")).positions.some((p) => p.symbol === "AAPL"));
  assert.equal((await c("order", { ...order, qty: 0.5 })).status, 400);
});
test("family accounts enforce ownership, require quotes and persist watchlists", async () => {
  const p = client(),
    k = client(),
    other = client(),
    details = {
      name: "Parent",
      email: "p@club.test",
      password: "examplepassword",
    };
  assert.equal((await p("state")).status, 401);
  await p("signup", details);
  await p("children", {
    ...details,
    name: "Kid",
    email: "k@club.test",
    cash: 2500,
  });
  const id = (await p("state")).children[0].id;
  assert.equal((await p("child/" + id)).cash, 2500);
  await k("login", { ...details, email: "k@club.test" });
  assert.equal((await k("children", details)).status, 403);
  await other("signup", { ...details, email: "other@club.test" });
  assert.equal((await other("child/" + id)).status, 403);
  await k("watch", { symbol: "DIS", add: true });
  assert.deepEqual((await p("child/" + id)).watch, ["DIS"]);
  assert.equal(
    (
      await k("order", {
        symbol: "DIS",
        qty: 1,
        price: 10984,
        side: "buy",
        request: "noquote",
      })
    ).status,
    400,
  );
  await k("logout", {});
  assert.equal((await k("state")).status, 401);
});

test("expanded catalog stocks support details, watches, orders and portfolio valuation", async () => {
  const c = client();
  await c("demo", {});
  const directory = await c("catalog");
  assert.ok(directory.stocks.length > 1000);
  const row = directory.stocks.find((s) => s.symbol === "F");
  assert.ok(row.marketCap > 0 && row.sector);
  const detail = await c("stock/F");
  assert.equal(detail.symbol, row.symbol);
  assert.equal((await c("watch", { symbol: "F", add: true })).status, 200);
  assert.equal(
    (
      await c("order", {
        symbol: "F",
        side: "buy",
        qty: 1,
        price: Math.round(detail.price * 100),
        request: "expanded-stock",
      })
    ).status,
    200,
  );
  const state = await c("state");
  assert.ok(state.watch.includes("F") && state.value > 0);
  assert.ok(state.positions.some((p) => p.symbol === "F" && p.qty === 1));
  assert.ok(state.stocks.length < directory.stocks.length);
});

test("a child can buy and sell on Sunday at Friday's last reported price", async (t) => {
  const { DatabaseSync } = await import("node:sqlite");
  const editor = new DatabaseSync(join(process.env.DATA_DIR, "club.sqlite"));
  const friday = Date.parse("2026-11-27T21:58:00Z");
  editor
    .prepare(
      "INSERT OR REPLACE INTO quotes(symbol,price,previous,at,fetched,provider) VALUES(?,?,?,?,?,?)",
    )
    .run("AAPL", 359.29, 355.58, friday, friday, "Yahoo Finance · After-hours");
  editor.close();
  t.mock.method(Date, "now", () => Date.parse("2026-11-29T12:00:00Z"));
  const parent = client(),
    child = client(),
    credentials = {
      name: "Sunday",
      email: "sunday@club.test",
      password: "examplepassword",
    };
  await parent("signup", { ...credentials, email: "weekend-parent@club.test" });
  await parent("children", credentials);
  await child("login", credentials);
  const shown = await child("stock/AAPL");
  assert.equal(shown.at, friday);
  assert.equal(shown.provider, "Yahoo Finance · After-hours");
  for (const side of ["buy", "sell"]) {
    assert.equal(
      (
        await child("order", {
          side,
          qty: 1,
          symbol: "AAPL",
          price: 35929,
          request: side,
        })
      ).status,
      200,
    );
  }
  assert.equal((await child("state")).cash, 9998);
});

test("lesson progress and plans persist per account and parents can view them", async () => {
  const p = client(),
    k = client(),
    other = client(),
    details = {
      name: "Learner",
      email: "learn-parent@club.test",
      password: "examplepassword",
    };
  await p("signup", details);
  await p("children", { ...details, email: "learner@club.test" });
  await k("login", { ...details, email: "learner@club.test" });
  assert.deepEqual((await k("state")).lessons, {});
  assert.equal((await k("lesson", { lesson: "stock", score: 2 })).status, 200);
  // A retake keeps the best score and counts the attempt.
  const after = await k("lesson", { lesson: "stock", score: 1 });
  assert.deepEqual(
    { score: after.lessons.stock.score, attempts: after.lessons.stock.attempts },
    { score: 2, attempts: 2 },
  );
  assert.equal((await k("lesson", { lesson: "stock", score: 3 })).lessons.stock.score, 3);
  assert.equal((await k("lesson", { lesson: "nope", score: 1 })).status, 400);
  assert.equal((await k("lesson", { lesson: "charts", score: 4 })).status, 400);
  assert.equal((await k("lesson", { lesson: "charts", score: 1.5 })).status, 400);

  const plan = { goal: "First car", years: "5–10 yrs", amount: 25, rules: [4, 0, 0] };
  assert.equal((await k("plan", plan)).plan.goal, "First car");
  assert.equal((await k("plan", { ...plan, rules: [9] })).status, 400);
  assert.equal((await k("plan", { ...plan, years: "soon" })).status, 400);

  const id = (await p("state")).children[0].id,
    seen = await p("child/" + id);
  assert.equal(seen.lessons.stock.score, 3);
  assert.deepEqual(seen.plan.rules, [0, 4]);
  await other("signup", { ...details, email: "learn-other@club.test" });
  assert.deepEqual((await other("state")).lessons, {});

  // Importing browser progress never overwrites results already on the server.
  const imported = await k("lessons/import", {
    results: [
      { lesson: "stock", score: 0 },
      { lesson: "mood", score: 2 },
    ],
    plan: { goal: "Old", years: "10+", amount: 5, rules: [] },
  });
  assert.equal(imported.lessons.stock.score, 3);
  assert.equal(imported.lessons.mood.score, 2);
  assert.equal(imported.plan.goal, "First car");
});

test("kids sign in with a username and PIN, and parents manage their accounts", async () => {
  const p = client(),
    k = client(),
    other = client(),
    parent = {
      name: "Manager",
      email: "manager@club.test",
      password: "examplepassword",
    };
  await p("signup", parent);
  const kid = { name: "Sam", username: "Sam_K", password: "4821", cash: 500 };
  assert.equal((await p("children", kid)).status, 200);
  assert.equal((await p("children", kid)).status, 400);
  assert.equal(
    (await p("children", { ...kid, username: "x", password: "4821" })).status,
    400,
  );
  assert.equal(
    (await p("children", { ...kid, username: "sam2", password: "12" })).status,
    400,
  );
  const [summary] = (await p("state")).children;
  assert.deepEqual(
    [summary.username, summary.cash, summary.value, summary.lessons],
    ["sam_k", 500, 500, 0],
  );
  assert.equal((await k("login", { login: "sam_k", password: "0000" })).status, 401);
  assert.equal((await k("login", { login: "SAM_K", password: "4821" })).status, 200);
  assert.equal((await k("state")).user.name, "Sam");

  await other("signup", { ...parent, email: "manager2@club.test" });
  assert.equal((await other("child/" + summary.id, { addCash: 5 })).status, 403);
  assert.equal((await p("child/" + summary.id, { addCash: -5 })).status, 400);
  assert.equal(
    (await p("child/" + summary.id, { addCash: 250, name: "Sammy" })).status,
    200,
  );
  const grown = await p("child/" + summary.id);
  assert.deepEqual([grown.cash, grown.initial, grown.user.name], [750, 750, "Sammy"]);

  // A new PIN signs the child out everywhere and replaces the old one.
  assert.equal((await p("child/" + summary.id, { password: "9999" })).status, 200);
  assert.equal((await k("state")).status, 401);
  assert.equal((await k("login", { login: "sam_k", password: "4821" })).status, 401);
  assert.equal((await k("login", { login: "sam_k", password: "9999" })).status, 200);

  assert.equal((await p("child/" + summary.id, { remove: true })).status, 200);
  assert.equal((await p("state")).children.length, 0);
  assert.equal((await k("state")).status, 401);
});

test("sign-in pauses after repeated wrong PINs", async () => {
  const p = client(),
    k = client();
  await p("signup", {
    name: "Careful",
    email: "careful@club.test",
    password: "examplepassword",
  });
  await p("children", { name: "Lee", username: "lee", password: "1234" });
  for (let i = 0; i < 5; i++)
    assert.equal((await k("login", { login: "lee", password: "0000" })).status, 401);
  assert.equal((await k("login", { login: "lee", password: "1234" })).status, 429);
});

test("lesson progress and the watchlist follow a practice user into a family account", async () => {
  const c = client();
  await c("demo", {});
  await c("lesson", { lesson: "stock", score: 3 });
  await c("watch", { symbol: "F", add: true });
  await c("signup", {
    name: "Keeper",
    email: "keeper@club.test",
    password: "examplepassword",
    cash: 2000,
  });
  const state = await c("state");
  assert.equal(state.user.role, "parent");
  assert.equal(state.lessons.stock.score, 3);
  assert.ok(state.watch.includes("F"));
  assert.deepEqual([state.cash, state.positions.length], [2000, 0]);
});

test("company names and headlines are tidied for kids", async () => {
  const { bySymbol, friendlyName } = await import("./catalog.mjs");
  const { headlines } = await import("./research.mjs");
  assert.equal(friendlyName("Home Depot Inc. (The)"), "Home Depot");
  assert.equal(friendlyName("Deere & Company"), "Deere & Company");
  assert.equal(bySymbol.get("PG").name, "Procter & Gamble");
  assert.equal(friendlyName("The Hershey Company"), "Hershey");
  assert.equal(friendlyName("lululemon athletica inc."), "lululemon athletica");
  const now = Date.now(),
    item = (headline, minutes) => ({
      headline,
      datetime: (now - minutes * 60000) / 1000,
      url: "https://news.test/" + minutes,
      source: "Test",
    });
  const picked = headlines(
    [
      item("Markets wrap: a quiet week", 1),
      item("Man faces 20 years in prison over Home Depot refunds", 2),
      item("Home Depot names a new chief executive", 3),
    ],
    now,
    { symbol: "HD", name: "Home Depot" },
  ).map((n) => n.title);
  assert.deepEqual(picked, [
    "Home Depot names a new chief executive",
    "Markets wrap: a quiet week",
  ]);
});

test("accounts change their own PIN and added cash never bends the chart", async () => {
  const p = client(),
    k = client(),
    tablet = client();
  await p("signup", {
    name: "Owner",
    email: "owner@club.test",
    password: "examplepassword",
  });
  await p("children", { name: "Ada", username: "ada", password: "1111" });
  await k("login", { login: "ada", password: "1111" });
  await tablet("login", { login: "ada", password: "1111" });
  assert.equal(
    (await k("password", { current: "0000", password: "2222" })).status,
    403,
  );
  assert.equal(
    (await k("password", { current: "1111", password: "22" })).status,
    400,
  );
  assert.equal(
    (await k("password", { current: "1111", password: "2222" })).status,
    200,
  );
  assert.equal((await k("state")).status, 200);
  assert.equal((await tablet("state")).status, 401);
  assert.equal((await tablet("login", { login: "ada", password: "1111" })).status, 401);
  assert.equal((await tablet("login", { login: "ada", password: "2222" })).status, 200);
  // Parents keep the 8-character minimum.
  assert.equal(
    (await p("password", { current: "examplepassword", password: "short" })).status,
    400,
  );
  const demo = client();
  await demo("demo", {});
  assert.equal(
    (await demo("password", { current: "", password: "whatever1" })).status,
    403,
  );

  const id = (await p("state")).children[0].id,
    before = (await k("state")).series;
  await p("child/" + id, { addCash: 300 });
  const after = (await k("state")).series;
  assert.ok(before.length > 0);
  assert.ok(after.every((point) => point.value === 10300));
});

test("the sample practice account looks used, and its seeded learning stays behind", async () => {
  const c = client();
  await c("demo", {});
  const state = await c("state"),
    held = Object.fromEntries(state.positions.map((p) => [p.symbol, p.qty]));
  assert.deepEqual(held, { AAPL: 16, DIS: 16, NVDA: 20, KO: 15, SPOT: 2, MSFT: 3 });
  assert.equal(state.trades.length, 12);
  // Cash is exactly what those trades and their $1 fees leave of $10,000.
  assert.equal(state.cash, 1105.99);
  const sells = state.trades.filter((t) => t.side === "sell");
  assert.ok(sells.some((t) => t.realized > 0) && sells.some((t) => t.realized < 0));
  assert.equal(Object.keys(state.lessons).length, 6);
  assert.equal(state.plan.goal, "A mountain bike");
  assert.ok(state.series.length > 150);
  assert.ok(Math.abs(state.series.at(-1).value - state.value) < 0.01);
  assert.ok(state.series[0].at < Date.now() - 170 * 86400000);

  // Only the lesson this visitor really takes moves to a family account.
  await c("lesson", { lesson: "time", score: 2 });
  await c("signup", {
    name: "Fresh",
    email: "fresh@club.test",
    password: "examplepassword",
  });
  const family = await c("state");
  assert.deepEqual(Object.keys(family.lessons), ["time"]);
  assert.equal(family.plan, null);
});
