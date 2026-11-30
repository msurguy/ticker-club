// Captures the desktop screenshots in docs/screenshots.
//
//   node scripts/screenshots.mjs
//
// It starts a private copy of the app on sample prices with a throwaway
// database, adds a made-up family, and photographs each screen with headless
// Chrome. Nothing here touches data/ or the running app.
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { bySymbol, sampleSeries } from "../server/catalog.mjs";

const PORT = 5211,
  DEBUG_PORT = 9333,
  BASE = "http://127.0.0.1:" + PORT,
  OUT = "docs/screenshots",
  WIDTH = 1280,
  HEIGHT = 800,
  CHROME = process.env.CHROME || "google-chrome",
  work = mkdtempSync(join(tmpdir(), "ticker-club-shots-")),
  wait = (ms) => new Promise((r) => setTimeout(r, ms)),
  children = [];
mkdirSync(OUT, { recursive: true });

async function until(check, what, tries = 100) {
  for (let i = 0; i < tries; i++) {
    try {
      const value = await check();
      if (value) return value;
    } catch {}
    await wait(200);
  }
  throw Error("Timed out waiting for " + what);
}
function start(command, args, env) {
  const child = spawn(command, args, { env, stdio: "ignore" });
  children.push(child);
  return child;
}
async function stop() {
  for (const child of children) child.kill();
  // Chrome keeps writing its profile for a moment after it is told to quit.
  await wait(800);
  rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
}

/* ---------- the app, on sample prices ---------- */
const env = { ...process.env, PORT, HOST: "127.0.0.1", DATA_DIR: join(work, "data") };
delete env.FINNHUB_API_KEY;
start(process.execPath, ["server/dev.mjs"], env);
await until(() => fetch(BASE + "/").then((r) => r.ok), "the app to start");

/* ---------- a made-up family ---------- */
function visitor() {
  let cookie = "";
  const call = async (path, body) => {
    const r = await fetch(BASE + "/api/" + path, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", cookie },
      body: body && JSON.stringify(body),
    });
    const set = r.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    if (!r.ok) throw Error(path + " failed: " + (await r.text()));
    return r.json();
  };
  call.token = () => cookie.split("=")[1];
  return call;
}
const parent = visitor();
await parent("signup", {
  name: "Alex Rivera",
  email: "alex@example.com",
  password: randomUUID(),
  cash: 10000,
});
await parent("children", { name: "Maya", username: "maya", password: randomUUID(), cash: 1000 });
await parent("children", { name: "Leo", username: "leo", password: randomUUID(), cash: 500 });
const kids = (await parent("state")).children;

// Family accounts are priced from saved quotes. With no data key there are
// none, so save the sample prices as quotes and write each child's history.
const db = new DatabaseSync(join(work, "data", "club.sqlite"));
db.exec("PRAGMA busy_timeout=5000");
const now = Date.now(),
  day = 86400000,
  price = (symbol) => bySymbol.get(symbol).price;
function history(uid, initial, trades, lessons, watch, plan) {
  const held = new Map();
  let cash = Math.round(initial * 100);
  for (const [ago, side, symbol, qty, ratio] of trades) {
    const cents = Math.round(price(symbol) * ratio * 100),
      p = held.get(symbol) || { qty: 0, basis: 0 },
      buy = side === "buy";
    db.prepare(
      "INSERT INTO trades(uid,symbol,side,qty,price,fee,realized,at) VALUES(?,?,?,?,?,?,?,?)",
    ).run(uid, symbol, side, qty, cents, 100, buy ? 0 : (cents - p.basis) * qty, now - ago * day - ((ago * 53) % 240) * 60000);
    cash += (buy ? -1 : 1) * cents * qty - 100;
    const left = p.qty + (buy ? qty : -qty);
    if (left) held.set(symbol, { qty: left, basis: buy ? (p.qty * p.basis + cents * qty) / left : p.basis });
    else held.delete(symbol);
  }
  db.prepare("UPDATE users SET cash=? WHERE id=?").run(cash, uid);
  for (const [symbol, p] of held) {
    db.prepare("INSERT INTO positions VALUES(?,?,?,?)").run(uid, symbol, p.qty, p.basis);
    const s = bySymbol.get(symbol);
    db.prepare(
      "INSERT OR REPLACE INTO quotes(symbol,price,previous,at,fetched,provider) VALUES(?,?,?,?,?,'Sample')",
    ).run(symbol, s.price, s.price / (1 + (s.change || 0) / 100), now - 60000, now);
  }
  for (const symbol of watch) db.prepare("INSERT INTO watch VALUES(?,?)").run(uid, symbol);
  for (const [lesson, score, attempts, ago] of lessons)
    db.prepare(
      "INSERT INTO lessons(uid,lesson,score,total,attempts,first,at) VALUES(?,?,?,3,?,?,?)",
    ).run(uid, lesson, score, attempts, now - ago * day, now - ago * day);
  if (plan) db.prepare("INSERT INTO plans VALUES(?,?,?)").run(uid, JSON.stringify(plan), now - 5 * day);
  const series = [...held].map(([symbol, p]) => [p.qty, sampleSeries(bySymbol.get(symbol))]);
  for (let i = 0; i <= 180; i++)
    db.prepare("INSERT OR REPLACE INTO snapshots(uid,at,value,source) VALUES(?,?,?,'finnhub')").run(
      uid,
      Math.floor((now - ((180 - i) / 180) ** 2 * 90 * day) / 60000) * 60000,
      cash + Math.round(100 * series.reduce((sum, [qty, prices]) => sum + qty * prices[i], 0)),
    );
}
history(
  kids[0].id,
  1000,
  [
    [62, "buy", "DIS", 3, 0.88],
    [47, "buy", "NKE", 4, 0.9],
    [33, "buy", "KO", 5, 0.95],
    [15, "sell", "NKE", 2, 1.04],
    [4, "buy", "RBLX", 2, 0.97],
  ],
  [
    ["stock", 3, 1, 60],
    ["prices", 3, 1, 55],
    ["charts", 3, 2, 48],
    ["numbers", 2, 1, 40],
    ["mood", 3, 1, 31],
    ["news", 2, 1, 17],
    ["diversify", 3, 1, 6],
  ],
  ["AAPL", "SPOT", "MCD"],
  { goal: "A telescope", years: "3–5 yrs", amount: 15, rules: [0, 2, 4] },
);
history(
  kids[1].id,
  500,
  [
    [21, "buy", "KO", 2, 0.96],
    [8, "buy", "DIS", 1, 1.03],
  ],
  [
    ["stock", 3, 1, 20],
    ["prices", 2, 2, 12],
    ["charts", 2, 1, 3],
  ],
  ["NKE", "RBLX"],
  null,
);
db.close();

/* ---------- headless Chrome ---------- */
start(
  CHROME,
  [
    "--headless=new",
    "--remote-debugging-port=" + DEBUG_PORT,
    "--user-data-dir=" + join(work, "chrome"),
    "--hide-scrollbars",
    "--no-first-run",
    "--window-size=" + WIDTH + "," + HEIGHT,
    "about:blank",
  ],
  process.env,
);
const target = await until(
  () =>
    fetch("http://127.0.0.1:" + DEBUG_PORT + "/json/list")
      .then((r) => r.json())
      .then((list) => list.find((t) => t.type === "page")),
  "Chrome",
);
const socket = new WebSocket(target.webSocketDebuggerUrl),
  pending = new Map();
let serial = 0;
await new Promise((resolve, reject) => {
  socket.onopen = resolve;
  socket.onerror = reject;
});
socket.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (!pending.has(message.id)) return;
  const { resolve, reject } = pending.get(message.id);
  pending.delete(message.id);
  message.error ? reject(Error(message.error.message)) : resolve(message.result);
};
const chrome = (method, params = {}) =>
  new Promise((resolve, reject) => {
    pending.set(++serial, { resolve, reject });
    socket.send(JSON.stringify({ id: serial, method, params }));
  });
const page = async (expression) => {
  const r = await chrome("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || "Page script failed");
  return r.result.value;
};
await chrome("Page.enable");
await chrome("Network.enable");
await chrome("Emulation.setDeviceMetricsOverride", {
  width: WIDTH,
  height: HEIGHT,
  deviceScaleFactor: 2,
  mobile: false,
});
const theme = (value) =>
  chrome("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-color-scheme", value }],
  });
async function signIn(token) {
  await chrome("Network.clearBrowserCookies");
  if (token) await chrome("Network.setCookie", { name: "club", value: token, url: BASE });
}
// Helpers available to the steps that play a lesson activity.
const PLAY = `
  const widget = () => document.querySelector(".lh-widget");
  const press = async (text, nth = 0) => {
    const found = [...widget().querySelectorAll("button")].filter((b) => !b.disabled && b.textContent.includes(text));
    if (!found[nth]) throw Error("No button: " + text);
    found[nth].click();
    await wait(250);
  };
  const slide = async (nth, value) => {
    const input = widget().querySelectorAll("input[type=range]")[nth];
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await wait(150);
  };
`;
// Open a page fresh, wait for something on it, optionally act, then capture.
// "tall" photographs the whole page instead of the first screenful.
async function shot(name, hash, ready, act, tall = false) {
  await chrome("Page.navigate", { url: "about:blank" });
  await chrome("Page.navigate", { url: BASE + "/" + hash });
  await until(() => page(`!!document.querySelector(${JSON.stringify(ready)})`), ready + " on " + name);
  await page("document.fonts.ready.then(() => true)");
  if (act) await page(`(async () => { const wait = (ms) => new Promise((r) => setTimeout(r, ms)); ${PLAY} ${act}; window.scrollTo(0, 0); return true; })()`);
  await wait(700);
  const height = tall
    ? await page("Math.max(document.documentElement.scrollHeight, innerHeight)")
    : HEIGHT;
  const { data } = await chrome("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: tall,
    clip: { x: 0, y: 0, width: WIDTH, height, scale: 1 },
  });
  writeFileSync(join(OUT, name + ".png"), Buffer.from(data, "base64"));
  console.log("saved " + join(OUT, name + ".png"));
}
const click = (text, scope = "button") =>
  `[...document.querySelectorAll(${JSON.stringify(scope)})].find((b) => b.textContent.includes(${JSON.stringify(text)})).click(); await wait(350)`;

try {
  await theme("light");
  // The practice account, as a first-time visitor sees it.
  await signIn(null);
  await shot("01-overview", "#/overview", ".holdings");
  await shot("02-explore", "#/explore", ".screener tbody tr");
  await shot("03-explore-all", "#/explore", ".screener tbody tr", click("All 5", ".shelves button"));
  await shot("04-company", "#/explore?stock=AAPL", ".ticket .primary:not(:disabled)");
  await shot(
    "05-sell-review",
    "#/overview?stock=NVDA",
    ".ticket .primary:not(:disabled)",
    click("Sell", ".ticket .switch button") + ";" + click("Review sell order"),
  );
  await shot("06-activity", "#/activity", ".tradetotals");
  await shot("07-glossary", "#/overview", ".holdings", `document.querySelector('.cardfoot .termbutton').click(); await wait(300)`);
  await shot("08-learn", "#/learn", ".lh-tile");
  await shot("09-lesson-activity", "#/learn/charts/2", ".lh-widget");
  await shot(
    "10-lesson-quiz",
    "#/learn/charts/99",
    ".lh-answers button",
    `document.querySelectorAll('.lh-answers button')[2].click(); await wait(200);` + click("Check answer", ".lh-nav button"),
  );
  await shot("11-lesson-plan", "#/learn/whennot/4", ".lh-widget");
  await shot("12-sign-in", "#/overview", ".profile", `document.querySelector('.profile').click(); await wait(200);` + click("Sign in", ".menu button"));
  // Lessons, part-way through their activities.
  const lesson = (name, hash, act) => shot(name, hash, ".lh-widget", act, true);
  await lesson("18-lesson-ownership", "#/learn/stock/1", `await slide(0, 7); await slide(1, 24000)`);
  await lesson(
    "19-lesson-supply-demand",
    "#/learn/prices/1",
    `for (const news of ["Good sales", "Hit new product", "CEO quits", "Good sales", "Factory fire", "Hit new product", "Good sales"]) await press(news)`,
  );
  await lesson(
    "20-lesson-chart-detective",
    "#/learn/charts/2",
    `await press("Uptrend"); await press("Next"); await press("Sideways")`,
  );
  await lesson("21-lesson-zoom-out", "#/learn/charts/3", `await press("5 years")`);
  await lesson("22-lesson-valuation", "#/learn/numbers/2", `await press("Fizz Rocket")`);
  await lesson("23-lesson-volatility", "#/learn/mood/2", `await slide(0, 8)`);
  await lesson(
    "24-lesson-headlines",
    "#/learn/news/1",
    `for (const item of [...widget().querySelectorAll(".lh-item")].slice(0, 3)) { item.querySelector("button").click(); await wait(200); }`,
  );
  await lesson(
    "25-lesson-diversify",
    "#/learn/diversify/1",
    `const firms = widget().querySelectorAll(".lh-firms button"); for (const i of [0, 2, 4]) { firms[i].click(); await wait(150); } widget().querySelector("button.primary").click(); await wait(400)`,
  );
  await lesson("26-lesson-compounding", "#/learn/time/1", `await slide(0, 200); await slide(1, 25); await slide(2, 30)`);
  await lesson(
    "27-lesson-timing",
    "#/learn/when/2",
    `for (let i = 0; i < 5; i++) await press("Wait a month"); await press("Invest all now")`,
  );
  await lesson("28-lesson-scenarios", "#/learn/whennot/1", `widget().querySelector(".lh-chips button").click(); await wait(300)`);
  await lesson(
    "29-lesson-roller-coaster",
    "#/learn/whennot/2",
    `for (const move of ["Hold", "Hold", "Buy $100", "Hold", "Hold", "Buy $100", "Hold"]) await press(move)`,
  );
  await theme("dark");
  await shot("13-overview-dark", "#/overview", ".holdings");
  await shot("14-company-dark", "#/explore?stock=DIS", ".ticket .primary:not(:disabled)");
  // A parent's view of the family.
  await theme("light");
  await signIn(parent.token());
  await shot("15-family", "#/family", ".childcard");
  await shot("16-family-child", "#/family/" + kids[0].id, ".childgrid");
  await shot("17-add-child", "#/family", ".childcard", click("Add a child", ".addchild"));
} finally {
  socket.close();
  await stop();
}
