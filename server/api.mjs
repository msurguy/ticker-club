import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { mkdirSync } from "node:fs";
import {
  catalog,
  retrieved,
  starterStocks,
  bySymbol,
  sampleSeries,
} from "./catalog.mjs";
import { research } from "./research.mjs";
import { market } from "./market.mjs";
import {
  LESSON_IDS,
  QUIZ_LENGTH,
  PLAN_YEARS,
  PLAN_RULES,
} from "../src/lessonIds.js";
const dir = process.env.DATA_DIR || "data";
mkdirSync(dir, { recursive: true });
const db = new DatabaseSync(dir + "/club.sqlite");
db.exec(`
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT,email TEXT UNIQUE,hash TEXT,role TEXT,parent INTEGER,cash INTEGER,initial INTEGER);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER,expires INTEGER);
CREATE TABLE IF NOT EXISTS positions(uid INTEGER,symbol TEXT,qty INTEGER,basis REAL,PRIMARY KEY(uid,symbol));
CREATE TABLE IF NOT EXISTS trades(id INTEGER PRIMARY KEY,uid INTEGER,symbol TEXT,side TEXT,qty INTEGER,price INTEGER,fee INTEGER,realized REAL,at INTEGER,request TEXT,UNIQUE(uid,request));
CREATE TABLE IF NOT EXISTS watch(uid INTEGER,symbol TEXT,PRIMARY KEY(uid,symbol));
CREATE TABLE IF NOT EXISTS quotes(symbol TEXT PRIMARY KEY,price REAL,previous REAL,at INTEGER,fetched INTEGER);
CREATE TABLE IF NOT EXISTS history(symbol TEXT,at INTEGER,price REAL,PRIMARY KEY(symbol,at));
CREATE TABLE IF NOT EXISTS snapshots(uid INTEGER,at INTEGER,value INTEGER,PRIMARY KEY(uid,at));
CREATE TABLE IF NOT EXISTS lessons(uid INTEGER,lesson TEXT,score INTEGER,total INTEGER,attempts INTEGER,first INTEGER,at INTEGER,PRIMARY KEY(uid,lesson));
CREATE TABLE IF NOT EXISTS plans(uid INTEGER PRIMARY KEY,data TEXT,at INTEGER);
`);
const feeds = market(db),
  one = (q, ...p) => db.prepare(q).get(...p),
  all = (q, ...p) => db.prepare(q).all(...p),
  run = (q, ...p) => db.prepare(q).run(...p);
// Older practice portfolios were valued exclusively with sample prices.
if (
  !all("PRAGMA table_info(snapshots)").some(
    (column) => column.name === "source",
  )
) {
  db.exec(`BEGIN IMMEDIATE;
    ALTER TABLE snapshots ADD COLUMN source TEXT NOT NULL DEFAULT 'finnhub';
    UPDATE snapshots SET source='sample' WHERE uid IN (SELECT id FROM users WHERE role='demo');
    COMMIT;`);
}
// Children can sign in with a username and short PIN instead of an email.
if (!all("PRAGMA table_info(users)").some((column) => column.name === "username"))
  db.exec("ALTER TABLE users ADD COLUMN username TEXT");
db.exec(
  "CREATE UNIQUE INDEX IF NOT EXISTS users_username ON users(username) WHERE username IS NOT NULL",
);
// With no market-data key the practice account runs on sample prices.
// SAMPLE_PRICES=1 puts every account on them (used by the static demo build).
const samplePrices = (role) =>
  (role === "demo" || process.env.SAMPLE_PRICES === "1") &&
  !process.env.FINNHUB_API_KEY;

const fail = (m, status = 400) => {
  throw Object.assign(new Error(m), { status });
};
const digest = (t) => createHash("sha256").update(t).digest("hex");
function session(res, id) {
  const token = randomBytes(32).toString("hex");
  run(
    "INSERT INTO sessions VALUES(?,?,?)",
    digest(token),
    id,
    Date.now() + 30 * 86400000,
  );
  res.setHeader(
    "Set-Cookie",
    "club=" +
      token +
      "; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000" +
      (process.env.COOKIE_SECURE === "1" ? "; Secure" : ""),
  );
}
const profile = (u) => ({
  id: u.id,
  name: u.name,
  role: u.role,
  email: u.email,
  username: u.username,
});
function hashed(pass) {
  const salt = randomBytes(16).toString("hex");
  return salt + "." + scryptSync(pass, salt, 64).toString("hex");
}
function matches(account, pass) {
  const [salt, hash] = account?.hash?.split(".") || [];
  return Boolean(
    hash &&
      timingSafeEqual(
        Buffer.from(hash, "hex"),
        scryptSync(String(pass).slice(0, 256), salt, 64),
      ),
  );
}
function cleanName(value) {
  const name = String(value || "").trim();
  if (!name || name.length > 60) fail("Enter a name of up to 60 characters.");
  return name;
}
// Accounts that sign in with a username (kids) may use a short PIN.
function checkSecret(pass, short) {
  if (
    typeof pass !== "string" ||
    pass.length < (short ? 4 : 8) ||
    pass.length > 256
  )
    fail(
      short
        ? "Choose a PIN or password with at least 4 characters."
        : "Choose a password of 8–256 characters.",
    );
}
function create(b, role, parent = null) {
  const name = cleanName(b.name),
    email =
      String(b.email || "")
        .trim()
        .toLowerCase() || null,
    username =
      (role === "child" &&
        String(b.username || "")
          .trim()
          .toLowerCase()) ||
      null,
    cash = Number(b.cash ?? 10000);
  if (username) {
    if (!/^[a-z0-9_.-]{3,20}$/.test(username))
      fail(
        "Usernames use 3–20 letters, numbers, dots, dashes or underscores.",
      );
  } else if (!email || !/^\S+@\S+\.\S+$/.test(email))
    fail(
      role === "child"
        ? "Choose a username for this child."
        : "Enter a valid email address.",
    );
  checkSecret(b.password, Boolean(username));
  if (!Number.isFinite(cash) || cash < 1 || cash > 1e7)
    fail("Choose starting cash between $1 and $10,000,000.");
  if (email && !username && one("SELECT id FROM users WHERE email=?", email))
    fail("That email is already registered.");
  if (username && one("SELECT id FROM users WHERE username=?", username))
    fail("That username is taken. Try another one.");
  return run(
    "INSERT INTO users(name,email,username,hash,role,parent,cash,initial) VALUES(?,?,?,?,?,?,?,?)",
    name,
    username ? null : email,
    username,
    hashed(b.password),
    role,
    parent,
    Math.round(cash * 100),
    Math.round(cash * 100),
  ).lastInsertRowid;
}
// Short PINs are guessable, so pause sign-in after repeated misses.
const misses = new Map();
function checkThrottle(who) {
  if (misses.get(who)?.until > Date.now())
    fail("Too many tries. Wait a few minutes, then try again.", 429);
}
function recordMiss(who) {
  if (misses.size > 5000) misses.clear();
  const m = misses.get(who) || { count: 0, until: 0 };
  if (++m.count >= 5) {
    m.count = 0;
    m.until = Date.now() + 5 * 60000;
  }
  misses.set(who, m);
}
// What a parent sees for each child on the family page.
function childSummary(c) {
  const positions = all("SELECT symbol,qty FROM positions WHERE uid=?", c.id);
  let value = c.cash / 100;
  for (const p of positions) {
    const q = feeds.latest(p.symbol);
    if (!q) {
      value = null;
      break;
    }
    value += p.qty * q.price;
  }
  const l = one(
      "SELECT COUNT(*) n,COALESCE(SUM(score),0) stars FROM lessons WHERE uid=?",
      c.id,
    ),
    t = one("SELECT COUNT(*) n,MAX(at) last FROM trades WHERE uid=?", c.id);
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    username: c.username,
    cash: c.cash / 100,
    initial: c.initial / 100,
    value,
    holdings: positions.length,
    lessons: l.n,
    stars: l.stars,
    trades: t.n,
    lastTrade: t.last,
  };
}
function removeAccount(id) {
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const table of [
      "sessions",
      "positions",
      "trades",
      "watch",
      "snapshots",
      "lessons",
      "plans",
    ])
      run("DELETE FROM " + table + " WHERE uid=?", id);
    run("DELETE FROM users WHERE id=?", id);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
// Without a market-data key the practice account runs on sample prices. Seed
// it as an account that has been used for a few months, so a first visit shows
// what the app looks like in real use: buys and sells (one at a loss), a mix
// of holdings, finished lessons, a plan and a chart with history.
const SAMPLE_TRADES = [
  // days ago, side, symbol, shares, price
  [170, "buy", "AAPL", 10, 167.2],
  [165, "buy", "DIS", 16, 83.46],
  [150, "buy", "NVDA", 30, 91.35],
  [120, "buy", "NKE", 12, 68.1],
  [96, "buy", "KO", 15, 64.8],
  [75, "sell", "NKE", 12, 73.45],
  [60, "buy", "AAPL", 6, 192.4],
  [41, "buy", "SPOT", 2, 498],
  [30, "buy", "TSLA", 4, 262.1],
  [22, "sell", "NVDA", 10, 128.9],
  [12, "sell", "TSLA", 4, 244.3],
  [9, "buy", "MSFT", 3, 431.25],
];
const SAMPLE_LESSONS = [
  // lesson, stars, tries, days ago
  ["stock", 3, 1, 168],
  ["prices", 3, 1, 160],
  ["charts", 2, 2, 131],
  ["numbers", 3, 1, 97],
  ["mood", 2, 1, 58],
  ["news", 3, 1, 20],
];
function sampleDemo() {
  const now = Date.now(),
    day = 86400000,
    id = run(
      "INSERT INTO users(name,role,cash,initial) VALUES('Jamie','demo',1000000,1000000)",
    ).lastInsertRowid,
    held = new Map();
  let cash = 1000000;
  for (const [ago, side, symbol, qty, price] of SAMPLE_TRADES) {
    const cents = Math.round(price * 100),
      p = held.get(symbol) || { qty: 0, basis: 0 },
      buy = side === "buy";
    run(
      "INSERT INTO trades(uid,symbol,side,qty,price,fee,realized,at) VALUES(?,?,?,?,?,?,?,?)",
      id,
      symbol,
      side,
      qty,
      cents,
      100,
      buy ? 0 : (cents - p.basis) * qty,
      // Spread across the school day rather than all at midnight.
      now - ago * day - ((ago * 37) % 300) * 60000,
    );
    cash += (buy ? -1 : 1) * cents * qty - 100;
    const left = p.qty + (buy ? qty : -qty);
    if (left)
      held.set(symbol, {
        qty: left,
        basis: buy ? (p.qty * p.basis + cents * qty) / left : p.basis,
      });
    else held.delete(symbol);
  }
  run("UPDATE users SET cash=? WHERE id=?", cash, id);
  for (const [symbol, p] of held)
    run("INSERT INTO positions VALUES(?,?,?,?)", id, symbol, p.qty, p.basis);
  for (const s of ["TSLA", "NKE", "AMZN", "RBLX", "GOOGL"])
    if (bySymbol.has(s)) run("INSERT INTO watch VALUES(?,?)", id, s);
  // first=0 and at=0 mark seeded learning, so it never follows a visitor into
  // a real family account as if they had earned it.
  for (const [lesson, score, attempts, ago] of SAMPLE_LESSONS)
    run(
      "INSERT INTO lessons(uid,lesson,score,total,attempts,first,at) VALUES(?,?,?,?,?,0,?)",
      id,
      lesson,
      score,
      QUIZ_LENGTH,
      attempts,
      now - ago * day,
    );
  run(
    "INSERT INTO plans VALUES(?,?,0)",
    id,
    JSON.stringify({
      goal: "A mountain bike",
      years: "3–5 yrs",
      amount: 25,
      rules: [0, 1, 4],
    }),
  );
  // Six months of chart, with readings bunched toward today so every range
  // (1D to ALL) has something to draw.
  const series = [...held].map(([symbol, p]) => [
    p.qty,
    sampleSeries(bySymbol.get(symbol)),
  ]);
  for (let i = 0; i <= 180; i++)
    run(
      "INSERT OR REPLACE INTO snapshots(uid,at,value,source) VALUES(?,?,?,'sample')",
      id,
      Math.floor((now - ((180 - i) / 180) ** 2 * 180 * day) / 60000) * 60000,
      cash +
        Math.round(
          100 * series.reduce((sum, [qty, prices]) => sum + qty * prices[i], 0),
        ),
    );
  return id;
}
function demo() {
  if (samplePrices("demo")) return sampleDemo();
  const id = run(
    "INSERT INTO users(name,role,cash,initial) VALUES('Jamie','demo',324594,1000000)",
  ).lastInsertRowid;
  for (const [symbol, qty, basis] of [
    ["AAPL", 16, 167.2],
    ["NVDA", 30, 91.35],
    ["DIS", 16, 83.46],
  ]) {
    run("INSERT INTO positions VALUES(?,?,?,?)", id, symbol, qty, basis * 100);
    run(
      "INSERT INTO trades(uid,symbol,side,qty,price,fee,realized,at) VALUES(?,?,?,?,?,?,?,?)",
      id,
      symbol,
      "buy",
      qty,
      Math.round(basis * 100),
      100,
      0,
      Date.now() - 200 * 86400000,
    );
  }
  for (const s of ["AAPL", "NVDA", "TSLA", "MSFT"])
    run("INSERT INTO watch VALUES(?,?)", id, s);
  return id;
}
function portfolioSymbols(id) {
  return [
    ...new Set([
      ...starterStocks.map((s) => s.symbol),
      ...all(
        "SELECT symbol FROM positions WHERE uid=? UNION SELECT symbol FROM watch WHERE uid=?",
        id,
        id,
      ).map((r) => r.symbol),
    ]),
  ];
}
function pricedStock(s, sample) {
  if (sample) return s;
  const q = feeds.latest(s.symbol);
  return {
    ...s,
    price: q?.price ?? null,
    at: q?.at,
    provider: q?.provider,
    change: q ? (q.price / q.previous - 1) * 100 : null,
  };
}
function learning(id) {
  const lessons = {};
  for (const r of all(
    "SELECT lesson,score,total,attempts,at FROM lessons WHERE uid=?",
    id,
  ))
    lessons[r.lesson] = {
      score: r.score,
      total: r.total,
      attempts: r.attempts,
      at: r.at,
    };
  const p = one("SELECT data,at FROM plans WHERE uid=?", id);
  return { lessons, plan: p ? { ...JSON.parse(p.data), at: p.at } : null };
}
function recordLesson(id, b) {
  const score = b.score;
  if (
    !LESSON_IDS.includes(b.lesson) ||
    !Number.isSafeInteger(score) ||
    score < 0 ||
    score > QUIZ_LENGTH
  )
    fail("Unknown lesson or score.");
  const now = Date.now();
  run(
    `INSERT INTO lessons(uid,lesson,score,total,attempts,first,at) VALUES(?,?,?,?,1,?,?)
     ON CONFLICT(uid,lesson) DO UPDATE SET score=MAX(score,excluded.score),attempts=attempts+1,at=excluded.at,
       first=CASE WHEN first=0 THEN excluded.first ELSE first END`,
    id,
    b.lesson,
    score,
    QUIZ_LENGTH,
    now,
    now,
  );
}
function savePlan(id, b) {
  const goal = String(b.goal ?? "").slice(0, 80),
    amount = b.amount,
    rules = b.rules;
  if (
    !PLAN_YEARS.includes(b.years) ||
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    amount > 100000 ||
    !Array.isArray(rules) ||
    rules.length > PLAN_RULES ||
    !rules.every((r) => Number.isSafeInteger(r) && r >= 0 && r < PLAN_RULES)
  )
    fail("Enter a valid plan.");
  run(
    "INSERT OR REPLACE INTO plans VALUES(?,?,?)",
    id,
    JSON.stringify({
      goal,
      years: b.years,
      amount,
      rules: [...new Set(rules)].sort((x, y) => x - y),
    }),
    Date.now(),
  );
}
function state(u) {
  const sample = samplePrices(u.role),
    source = sample ? "sample" : "finnhub",
    stocks = portfolioSymbols(u.id).map((t) =>
      pricedStock(bySymbol.get(t), sample),
    ),
    positions = all(
      "SELECT symbol,qty,basis/100 AS basis FROM positions WHERE uid=?",
      u.id,
    );
  const complete = positions.every(
      (p) => stocks.find((s) => s.symbol === p.symbol)?.price != null,
    ),
    value = complete
      ? u.cash / 100 +
        positions.reduce(
          (v, p) => v + p.qty * stocks.find((s) => s.symbol === p.symbol).price,
          0,
        )
      : null;
  if (value != null)
    run(
      "INSERT OR REPLACE INTO snapshots(uid,at,value,source) VALUES(?,?,?,?)",
      u.id,
      Math.floor(Date.now() / 60000) * 60000,
      Math.round(value * 100),
      source,
    );
  return {
    user: profile(u),
    quoteSource: source,
    stocks,
    positions,
    cash: u.cash / 100,
    initial: u.initial / 100,
    value,
    watch: all("SELECT symbol FROM watch WHERE uid=? ORDER BY rowid", u.id).map(
      (r) => r.symbol,
    ),
    trades: all(
      "SELECT id,symbol,side,qty,price/100.0 price,fee/100.0 fee,realized/100.0 realized,at FROM trades WHERE uid=? ORDER BY at DESC,id DESC",
      u.id,
    ),
    series: all(
      "SELECT at,value/100.0 AS value FROM snapshots WHERE uid=? AND source=? ORDER BY at",
      u.id,
      source,
    ),
    ...learning(u.id),
    children:
      u.role === "parent"
        ? all("SELECT * FROM users WHERE parent=? ORDER BY id", u.id).map(
            childSummary,
          )
        : [],
  };
}
export async function api(req, res) {
  try {
    const path = new URL(req.url, "http://local").pathname;
    const post = req.method === "POST";
    if (
      post &&
      req.headers.origin &&
      new URL(req.headers.origin).host !== req.headers.host
    )
      fail("Cross-origin request rejected.", 403);
    let b = {};
    if (post) {
      let body = "";
      for await (const part of req) {
        body += part;
        if (body.length > 12000) fail("Request too large.", 413);
      }
      try {
        b = JSON.parse(body || "{}");
      } catch {
        fail("Invalid request.");
      }
    }
    const token =
      (req.headers.cookie || "").match(/(?:^|; )club=([a-f0-9]+)/)?.[1] || "";
    let u = one(
        "SELECT u.* FROM users u JOIN sessions s ON s.uid=u.id WHERE token=? AND expires>?",
        digest(token),
        Date.now(),
      ),
      out = { ok: true };
    if (post && path === "/api/demo") {
      if (!u) {
        const id = demo();
        session(res, id);
      }
    } else if (post && path === "/api/signup") {
      const id = create(b, "parent");
      // Learning and the watchlist carry over from the practice account.
      if (u?.role === "demo") {
        run(
          "INSERT OR IGNORE INTO lessons SELECT ?,lesson,score,total,attempts,first,at FROM lessons WHERE uid=? AND first>0",
          id,
          u.id,
        );
        run(
          "INSERT OR IGNORE INTO plans SELECT ?,data,at FROM plans WHERE uid=? AND at>0",
          id,
          u.id,
        );
        run(
          "INSERT OR IGNORE INTO watch SELECT ?,symbol FROM watch WHERE uid=? ORDER BY rowid",
          id,
          u.id,
        );
      }
      session(res, id);
    } else if (post && path === "/api/login") {
      const who = String(b.login ?? b.email ?? "")
        .trim()
        .toLowerCase();
      checkThrottle(who);
      const a =
        who && one("SELECT * FROM users WHERE email=? OR username=?", who, who);
      if (!matches(a, b.password)) {
        recordMiss(who);
        fail("That name and password don't match. Try again.", 401);
      }
      misses.delete(who);
      session(res, a.id);
    } else {
      if (!u) fail("Sign in to continue.", 401);
      if (path === "/api/state" && !post) {
        if (!samplePrices(u.role))
          await Promise.all(
            [
              ...portfolioSymbols(u.id),
              ...all(
                "SELECT DISTINCT symbol FROM positions WHERE uid IN (SELECT id FROM users WHERE parent=?)",
                u.id,
              ).map((r) => r.symbol),
            ].map((t) => feeds.quote(t)),
          );
        out = state(u);
      } else if (!post && path === "/api/catalog") {
        out = { retrieved, stocks: catalog };
      } else if (!post && path.startsWith("/api/stock/")) {
        const s = bySymbol.get(path.slice("/api/stock/".length));
        if (!s) fail("Unknown stock.", 404);
        if (!samplePrices(u.role)) await feeds.tradingQuote(s.symbol);
        out = pricedStock(s, samplePrices(u.role));
      } else if (post && path === "/api/password") {
        // Anyone with an account can change their own PIN or password.
        if (u.role === "demo") fail("Create an account first.", 403);
        const who = "change:" + u.id;
        checkThrottle(who);
        if (!matches(u, b.current)) {
          recordMiss(who);
          fail("That isn't your current PIN or password.", 403);
        }
        checkSecret(b.password, Boolean(u.username));
        misses.delete(who);
        run("UPDATE users SET hash=? WHERE id=?", hashed(b.password), u.id);
        // Other devices must sign in again; this one stays signed in.
        run(
          "DELETE FROM sessions WHERE uid=? AND token<>?",
          u.id,
          digest(token),
        );
      } else if (post && path === "/api/logout") {
        run("DELETE FROM sessions WHERE token=?", digest(token));
        res.setHeader(
          "Set-Cookie",
          "club=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict",
        );
      } else if (path.startsWith("/api/child/") && !post) {
        const c = one(
          "SELECT * FROM users WHERE id=? AND parent=?",
          path.split("/").pop(),
          u.id,
        );
        if (u.role !== "parent" || !c) fail("Family access required.", 403);
        await Promise.all(portfolioSymbols(c.id).map((t) => feeds.quote(t)));
        out = state(c);
      } else if (post && /^\/api\/child\/\d+$/.test(path)) {
        const c = one(
          "SELECT * FROM users WHERE id=? AND parent=?",
          path.split("/").pop(),
          u.id,
        );
        if (u.role !== "parent" || !c) fail("Family access required.", 403);
        if (b.remove === true) removeAccount(c.id);
        else {
          const name = b.name === undefined ? null : cleanName(b.name),
            add = b.addCash === undefined ? null : Number(b.addCash);
          if (b.password !== undefined)
            checkSecret(b.password, Boolean(c.username));
          if (add !== null && (!Number.isFinite(add) || add < 1 || add > 1e7))
            fail("Add between $1 and $10,000,000.");
          if (name) run("UPDATE users SET name=? WHERE id=?", name, c.id);
          if (b.password !== undefined) {
            run("UPDATE users SET hash=? WHERE id=?", hashed(b.password), c.id);
            run("DELETE FROM sessions WHERE uid=?", c.id);
          }
          // Added cash counts as money put in, so it never looks like a gain.
          if (add !== null) {
            run(
              "UPDATE users SET cash=cash+?,initial=initial+? WHERE id=?",
              Math.round(add * 100),
              Math.round(add * 100),
              c.id,
            );
            // Lift earlier chart points by the same amount, so the chart keeps
            // showing investing results instead of a jump on allowance day.
            run(
              "UPDATE snapshots SET value=value+? WHERE uid=?",
              Math.round(add * 100),
              c.id,
            );
          }
        }
      } else if (post && path === "/api/children") {
        if (u.role !== "parent") fail("Parent access required.", 403);
        create(b, "child", u.id);
      } else if (post && path === "/api/lesson") {
        recordLesson(u.id, b);
        out = learning(u.id);
      } else if (post && path === "/api/lessons/import") {
        // One-time move of progress that older builds kept in the browser.
        if (!Array.isArray(b.results) || b.results.length > LESSON_IDS.length)
          fail("Invalid lesson import.");
        db.exec("BEGIN IMMEDIATE");
        try {
          for (const r of b.results)
            if (!one("SELECT 1 FROM lessons WHERE uid=? AND lesson=?", u.id, r?.lesson))
              recordLesson(u.id, r || {});
          if (b.plan && !one("SELECT 1 FROM plans WHERE uid=?", u.id))
            savePlan(u.id, b.plan);
          db.exec("COMMIT");
        } catch (e) {
          db.exec("ROLLBACK");
          throw e;
        }
        out = learning(u.id);
      } else if (post && path === "/api/plan") {
        savePlan(u.id, b);
        out = learning(u.id);
      } else if (post && path === "/api/watch") {
        if (!bySymbol.has(b.symbol)) fail("Unknown stock.");
        if (b.add)
          run("INSERT OR IGNORE INTO watch VALUES(?,?)", u.id, b.symbol);
        else run("DELETE FROM watch WHERE uid=? AND symbol=?", u.id, b.symbol);
      } else if (path.startsWith("/api/research/") && !post) {
        const symbol = path.slice("/api/research/".length);
        if (!bySymbol.has(symbol)) fail("Unknown stock.");
        out = await research(symbol, bySymbol.get(symbol).name);
      } else if (path.startsWith("/api/history/") && !post) {
        const s = bySymbol.get(path.split("/").pop());
        if (!s) fail("Unknown stock.");
        out = samplePrices(u.role)
          ? sampleSeries(s).map((value, i) => ({
              value,
              at: Date.now() - (180 - i) * 4 * 3600000,
            }))
          : all(
              "SELECT at,price AS value FROM history WHERE symbol=? ORDER BY at",
              s.symbol,
            );
      } else if (post && path === "/api/order") {
        const s = bySymbol.get(b.symbol),
          n = b.qty;
        if (
          !s ||
          !Number.isSafeInteger(n) ||
          n < 1 ||
          n > 1000000 ||
          !["buy", "sell"].includes(b.side) ||
          typeof b.request !== "string" ||
          !b.request.length
        )
          fail("Enter a valid whole-share order.");
        if (
          !one(
            "SELECT id FROM trades WHERE uid=? AND request=?",
            u.id,
            b.request,
          )
        ) {
          let price = s.price;
          if (!samplePrices(u.role)) {
            const q = await feeds.tradingQuote(s.symbol);
            if (!q) fail("Waiting for a Finnhub quote.");
            price = q.price;
          }
          const cents = Math.round(price * 100),
            gross = cents * n,
            buy = b.side === "buy";
          if (b.price !== cents)
            fail("The price changed. Refresh the quote and review again.");
          db.exec("BEGIN IMMEDIATE");
          try {
            if (
              one(
                "SELECT id FROM trades WHERE uid=? AND request=?",
                u.id,
                b.request,
              )
            ) {
              db.exec("COMMIT");
              res.writeHead(200, { "Content-Type": "application/json" });
              res.end('{"ok":true}');
              return;
            }
            const a = one("SELECT cash FROM users WHERE id=?", u.id),
              p = one(
                "SELECT * FROM positions WHERE uid=? AND symbol=?",
                u.id,
                b.symbol,
              ) || { qty: 0, basis: 0 };
            if (buy && a.cash < gross + 100)
              fail("There is not enough buying power for this order.");
            if (!buy && p.qty < n) fail("You can only sell shares you own.");
            const qty = p.qty + (buy ? n : -n),
              basis = buy ? (p.qty * p.basis + gross) / qty : p.basis;
            if (qty)
              run(
                "INSERT OR REPLACE INTO positions VALUES(?,?,?,?)",
                u.id,
                s.symbol,
                qty,
                basis,
              );
            else
              run(
                "DELETE FROM positions WHERE uid=? AND symbol=?",
                u.id,
                s.symbol,
              );
            run(
              "UPDATE users SET cash=cash+? WHERE id=?",
              (buy ? -gross : gross) - 100,
              u.id,
            );
            run(
              "INSERT INTO trades(uid,symbol,side,qty,price,fee,realized,at,request) VALUES(?,?,?,?,?,?,?,?,?)",
              u.id,
              s.symbol,
              b.side,
              n,
              cents,
              100,
              buy ? 0 : (cents - p.basis) * n,
              Date.now(),
              b.request,
            );
            db.exec("COMMIT");
          } catch (e) {
            db.exec("ROLLBACK");
            throw e;
          }
        }
      } else fail("Page not found.", 404);
    }
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(out));
  } catch (e) {
    if (!e.status) console.error(e.message);
    res.writeHead(e.status || 500, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        error: e.status
          ? e.message
          : "The server could not complete this request.",
      }),
    );
  }
}
