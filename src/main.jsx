import React, { useState, useEffect, useRef, useMemo } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/dm-sans";
import {
  LayoutDashboard,
  Compass,
  History,
  BookOpen,
  ChevronDown,
  Users,
  ArrowRight,
  ChevronRight,
  Search,
  Wallet,
  Eye,
  EyeOff,
  Plus,
  TrendingUp,
  TrendingDown,
  BriefcaseBusiness,
  Bookmark,
  Check,
  LogOut,
  KeyRound,
  ChartNoAxesCombined,
} from "lucide-react";
import { Explore } from "./Explore";
import { Learn, LESSONS } from "./Learn";
import { Family } from "./Family";
import { StockDialog } from "./Trade";
import { Holdings, TradeLog, TradeTotals } from "./Portfolio";
import { Modal, Term, SecretInput } from "./ui";
import {
  Chart,
  RangePicker,
  Brand,
  Spark,
  money,
  percent,
  tone,
  rangeChange,
} from "./visuals";
import "./tokens.css";
import "./style.css";
const TABS = [
  ["overview", "Overview", LayoutDashboard],
  ["explore", "Explore", Compass],
  ["activity", "Activity", History],
  ["learn", "Learn", BookOpen],
  ["family", "Family", Users],
];
const PAGES = {
  overview: ["Portfolio overview", "A snapshot of your investments and virtual cash."],
  explore: ["Explore stocks", "Find a company, explore its price, and practice investing."],
  activity: ["Trading activity", "Review the trades you’ve made with virtual money."],
  learn: [
    "Learning hub",
    "Ten hands-on lessons on reading the market and knowing when to invest — and when not to.",
  ],
  family: ["Family", "See how each child is investing and learning."],
};
// The GitHub Pages build has no server: requests go to the server code
// running in the browser instead (src/demo/backend.js).
const DEMO = Boolean(import.meta.env.VITE_DEMO);
async function api(path, body) {
  if (DEMO) return (await import("demo-backend")).demoApi(path, body);
  const r = await fetch(
    "/api/" + path,
    body === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "Please try again.");
  return data;
}

/* ---------- routing ----------
   The address keeps the current page, lesson and open company, so refresh,
   back and shared links all land in the right place:
   #/explore?stock=AAPL   #/learn/charts/3   #/family/12 */
function readRoute() {
  const [path, query = ""] = location.hash.replace(/^#\/?/, "").split("?"),
    [tab, arg, arg2] = path.split("/").map(decodeURIComponent),
    q = new URLSearchParams(query);
  return {
    tab: TABS.some(([t]) => t === tab) ? tab : "overview",
    arg: arg || null,
    arg2: arg2 || null,
    stock: q.get("stock"),
    watch: q.has("watch"),
  };
}
function writeRoute({ tab, arg, arg2, stock, watch }) {
  const q = new URLSearchParams();
  if (watch) q.set("watch", "1");
  if (stock) q.set("stock", stock);
  return (
    "#/" +
    [tab, arg, arg && arg2].filter(Boolean).map(encodeURIComponent).join("/") +
    (q.size ? "?" + q : "")
  );
}
function useRoute() {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const sync = () => setRoute(readRoute());
    addEventListener("hashchange", sync);
    return () => removeEventListener("hashchange", sync);
  }, []);
  const go = (next, { replace = false } = {}) => {
    const hash = writeRoute(next);
    if (hash === location.hash) return;
    if (replace) {
      history.replaceState(null, "", hash);
      setRoute(readRoute());
    } else location.hash = hash;
  };
  return [route, go];
}

const RANGE_WORDS = {
  "1D": "in the last day",
  "1W": "in the last week",
  "1M": "in the last month",
  "3M": "in the last 3 months",
};
function savedTheme() {
  try {
    return localStorage.getItem("tc-theme") || "auto";
  } catch {
    return "auto";
  }
}
function App() {
  const [d, D] = useState(null),
    [route, go] = useRoute(),
    [modal, M] = useState(""),
    [range, R] = useState("1M"),
    [hidden, H] = useState(false),
    [err, E] = useState(""),
    [busy, B] = useState(false),
    [toast, setToast] = useState(null),
    [menu, G] = useState(false),
    [theme, setTheme] = useState(savedTheme);
  const guard = useRef(false),
    seeds = useRef(new Map()),
    menuBox = useRef();
  const refresh = async () => {
    const next = await api("state");
    D(next);
    return next;
  };
  // "auto" follows the device; light and dark are a personal override.
  useEffect(() => {
    if (theme === "auto") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("tc-theme", theme);
    } catch {}
  }, [theme]);
  const notify = (text, action) => setToast({ text, action, id: Date.now() });
  useEffect(() => {
    (async () => {
      try {
        await api("demo", {});
        const first = await refresh();
        // A parent opening the app most wants to see how the kids are doing.
        if (!location.hash && first.children.length)
          go({ tab: "family" }, { replace: true });
      } catch (e) {
        E(e.message);
      }
    })();
  }, []);
  useEffect(() => {
    if (!d || d.quoteSource === "sample") return;
    const timer = setInterval(
      () => refresh().catch((e) => E(e.message)),
      60000,
    );
    return () => clearInterval(timer);
  }, [d?.user.id, d?.quoteSource]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.action ? 6000 : 3200);
    return () => clearTimeout(t);
  }, [toast]);
  // The profile menu closes like any menu: click away or press Escape.
  useEffect(() => {
    if (!menu) return;
    const away = (e) => !menuBox.current?.contains(e.target) && G(false),
      key = (e) => e.key === "Escape" && G(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [menu]);
  const parent = d?.user.role === "parent",
    tab = route.tab === "family" && !parent ? "overview" : route.tab,
    lessonIndex =
      tab === "learn" && route.arg
        ? LESSONS.findIndex((l) => l.id === route.arg)
        : -1,
    lesson = lessonIndex < 0 ? null : lessonIndex;
  useEffect(() => {
    window.scrollTo(0, 0);
    E("");
    G(false);
  }, [tab, route.arg]);
  useEffect(() => {
    document.title =
      (lesson != null ? LESSONS[lesson].title : PAGES[tab][0]) +
      " · Ticker Club";
  }, [tab, lesson]);
  const live = useMemo(
    () =>
      new Map(
        (d?.stocks || [])
          .filter((s) => s.price != null)
          .map((s) => [s.symbol, s]),
      ),
    [d],
  );
  if (!d)
    return (
      <main className="loading">
        <img src={import.meta.env.BASE_URL + "mark.svg"} width="50" alt="" />
        <h1>Ticker Club</h1>
        <p role="status">{err || "Opening your portfolio…"}</p>
        {err && (
          <button className="outline" onClick={() => location.reload()}>
            Try again
          </button>
        )}
      </main>
    );
  const act = async (fn) => {
    if (guard.current) return;
    guard.current = true;
    B(true);
    E("");
    try {
      await fn();
    } catch (e) {
      E(e.message);
    } finally {
      guard.current = false;
      B(false);
    }
  };
  const open = (m) => {
      E("");
      G(false);
      M(m);
    },
    nav = (t) => go({ tab: t }),
    detail = (s, row) => {
      if (row) seeds.current.set(s, row);
      go({ ...route, stock: s });
    },
    stock = (s) => d.stocks.find((x) => x.symbol === s),
    demo = d.user.role === "demo",
    gain = d.value == null ? null : d.value - d.initial,
    vis = (v) => (hidden ? "••••" : money(v)),
    learnDone = LESSONS.filter((l) => d.lessons[l.id]).length,
    nextLesson = Math.max(
      0,
      LESSONS.findIndex((l) => !d.lessons[l.id]),
    ),
    onLearning = (r) => D((x) => ({ ...x, ...r })),
    setLesson = (i) =>
      go({ tab: "learn", arg: i == null ? null : LESSONS[i].id }),
    watch = (s) =>
      act(async () => {
        const add = !d.watch.includes(s);
        await api("watch", { symbol: s, add });
        await refresh();
        notify(add ? "Added to your watchlist" : "Removed from your watchlist");
      });
  const tabs = TABS.filter(([t]) => t !== "family" || parent);
  const account = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget)),
      signup = modal === "signup";
    await act(async () => {
      if (modal === "password") {
        if (body.password !== body.again)
          throw Error("The two new entries don’t match. Type them again.");
        await api("password", body);
        open("");
        return notify("Saved. Use your new " + secretWord + " next time.");
      }
      await api(modal, body);
      const next = await refresh();
      open("");
      if (signup) {
        go({ tab: "family" });
        notify("Welcome to Ticker Club");
      } else {
        go({ tab: next.children.length ? "family" : "overview" });
        notify("Signed in");
      }
    });
  };
  const secretWord = d.user.username ? "PIN" : "password",
    moved = hidden ? null : rangeChange(d.series, range),
    first = d.positions[0] ?? { symbol: d.watch[0] ?? "AAPL" },
    mine = {
      first: stock(first.symbol) ?? { symbol: "AAPL", name: "Apple" },
      count: d.positions.length,
      sectors: new Set(d.positions.map((p) => stock(p.symbol)?.sector)).size,
      trades: d.trades.length,
    };
  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header>
        <div className="headerInner">
          <button className="wordmark" onClick={() => nav("overview")}>
            <img src={import.meta.env.BASE_URL + "mark.svg"} alt="" />
            Ticker Club
          </button>
          <nav aria-label="Main navigation">
            {tabs.map(([t, label, I]) => (
              <button
                className={tab === t ? "active" : ""}
                aria-current={tab === t ? "page" : undefined}
                key={t}
                onClick={() => nav(t)}
              >
                <I size={17} />
                {label}
              </button>
            ))}
          </nav>
          <div className="profilebox" ref={menuBox}>
            <button
              className="profile"
              aria-expanded={menu}
              aria-haspopup="menu"
              onClick={() => G(!menu)}
            >
              <span className="avatar">
                {d.user.name.slice(0, 1).toUpperCase()}
              </span>
              <b>{d.user.name}</b>
              <ChevronDown size={15} />
            </button>
            {menu && (
              <div className="menu" role="menu">
                <p className="menuwho">
                  {demo
                    ? "Practice account"
                    : (parent ? "Parent" : "Investor") +
                      " · " +
                      (d.user.username || d.user.email)}
                </p>
                {demo ? (
                  <>
                    <button role="menuitem" onClick={() => open("signup")}>
                      Create family account
                    </button>
                    <button role="menuitem" onClick={() => open("login")}>
                      Sign in
                    </button>
                  </>
                ) : (
                  <>
                    {parent && (
                      <button role="menuitem" onClick={() => nav("family")}>
                        <Users size={15} />
                        Family
                      </button>
                    )}
                    <button role="menuitem" onClick={() => open("password")}>
                      <KeyRound size={15} />
                      Change {secretWord}
                    </button>
                    <button
                      role="menuitem"
                      onClick={() =>
                        act(async () => {
                          await api("logout", {});
                          history.replaceState(null, "", location.pathname);
                          location.reload();
                        })
                      }
                    >
                      <LogOut size={15} />
                      Sign out
                    </button>
                  </>
                )}
                <div className="themepick" role="group" aria-label="Colors">
                  {[
                    ["auto", "Auto"],
                    ["light", "Light"],
                    ["dark", "Dark"],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      aria-pressed={theme === value}
                      className={theme === value ? "on" : ""}
                      onClick={() => setTheme(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>
      <main id="content">
        {lesson == null && !(tab === "family" && route.arg) && (
          <div className="pagehead">
            <div>
              {tab !== "family" && (
                <div className="mode">
                  <span /> PAPER TRADING
                  <Term k="paper" />
                </div>
              )}
              <h1>{PAGES[tab][0]}</h1>
              <p>{PAGES[tab][1]}</p>
            </div>
            {tab === "overview" && (
              <button className="primary" onClick={() => nav("explore")}>
                <Search size={17} />
                Explore stocks
              </button>
            )}
          </div>
        )}
        {err && !modal && (
          <p role="alert" className="error">
            {err}
          </p>
        )}
        {tab === "overview" ? (
          <div className="dashboard">
            <div className="column">
              {parent && !d.children.length && (
                <section className="card setup">
                  <div>
                    <h2>Add your kids</h2>
                    <p>
                      Give each child their own sign-in, virtual cash and
                      lessons.
                    </p>
                  </div>
                  <button className="primary" onClick={() => nav("family")}>
                    Set up family <ArrowRight size={15} />
                  </button>
                </section>
              )}
              <section className="card performance">
                <div className="cardtop">
                  <h2>
                    <ChartNoAxesCombined size={20} />
                    <Term k="value">Portfolio value</Term>
                  </h2>
                  <button
                    className="bare"
                    aria-label={hidden ? "Show amounts" : "Hide amounts"}
                    aria-pressed={hidden}
                    onClick={() => H(!hidden)}
                  >
                    {hidden ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                <div className="balance">{vis(d.value)}</div>
                <div className="gainline">
                  <span className={"gain " + tone(gain)}>
                    {gain < 0 ? (
                      <TrendingDown size={14} />
                    ) : (
                      <TrendingUp size={14} />
                    )}
                    {hidden
                      ? "••••"
                      : (gain >= 0 ? "+" : "") +
                        money(gain) +
                        " (" +
                        percent(
                          gain == null ? null : (gain / d.initial) * 100,
                        ) +
                        ")"}
                  </span>
                  <span>since you started with {vis(d.initial)}</span>
                </div>
                {moved && (
                  <div className="gainline moved">
                    <b className={tone(moved.amount)}>
                      {(moved.amount >= 0 ? "+" : "−") +
                        money(Math.abs(moved.amount)) +
                        " (" +
                        percent(moved.percent) +
                        ")"}
                    </b>
                    <span>{RANGE_WORDS[range]}</span>
                  </div>
                )}
                <RangePicker value={range} onChange={R} />
                {hidden ? (
                  <div className="chartempty">Amounts hidden</div>
                ) : (
                  <Chart
                    series={d.series}
                    range={range}
                    empty="Your chart starts as soon as your first price arrives."
                  />
                )}
                <div className="cardfoot">
                  <span>
                    <Wallet size={18} />
                    <Term k="buyingPower">Buying power</Term>
                  </span>
                  <b>{vis(d.cash)}</b>
                </div>
              </section>
              <section className="card">
                <div className="cardtop padded">
                  <h2>
                    <BriefcaseBusiness size={20} />
                    My holdings
                  </h2>
                  <span className="tag">
                    {d.positions.length}{" "}
                    {d.positions.length === 1 ? "stock" : "stocks"}
                  </span>
                </div>
                <Holdings data={d} onOpen={detail} hidden={hidden} />
                {!d.positions.length && (
                  <button
                    className="watchlink"
                    onClick={() => nav("explore")}
                  >
                    Find your first company <ChevronRight size={15} />
                  </button>
                )}
              </section>
            </div>
            <aside className="column">
              <section className="card watchcard">
                <div className="cardtop">
                  <h2>
                    <Bookmark size={20} />
                    Watchlist
                  </h2>
                  <button
                    className="icon"
                    aria-label="Add a stock to watchlist"
                    onClick={() => nav("explore")}
                  >
                    <Plus size={17} />
                  </button>
                </div>
                {d.watch.slice(0, 4).map((t) => {
                  const s = stock(t);
                  return (
                    <button
                      className="stockrow wrow"
                      key={t}
                      onClick={() => detail(t)}
                    >
                      <Brand s={t} />
                      <span className="grow">
                        <strong>{s.name}</strong>
                        <small>{t}</small>
                      </span>
                      {d.quoteSource === "sample" && (
                        <Spark s={t} down={s.change < 0} />
                      )}
                      <span className="right">
                        <strong>{money(s.price)}</strong>
                        <small className={tone(s.change)}>
                          {percent(s.change)}
                        </small>
                      </span>
                    </button>
                  );
                })}
                {!d.watch.length && (
                  <p className="empty">
                    Follow companies you’re curious about. Tap the bookmark on
                    any stock.
                  </p>
                )}
                <button
                  className="watchlink"
                  onClick={() =>
                    go({ tab: "explore", watch: d.watch.length > 0 })
                  }
                >
                  {d.watch.length > 4
                    ? "View all " + d.watch.length
                    : d.watch.length
                      ? "View watchlist"
                      : "Find companies"}{" "}
                  <ChevronRight size={15} />
                </button>
              </section>
              <section className="card learncard">
                <div className="art">
                  <span>
                    <BookOpen size={14} /> LEARN
                  </span>
                  <img src={import.meta.env.BASE_URL + "sprout.svg"} alt="" />
                </div>
                <div className="learntext">
                  <small>
                    {learnDone} of {LESSONS.length} lessons complete
                  </small>
                  <h2>
                    {learnDone === LESSONS.length
                      ? "All lessons complete!"
                      : LESSONS[nextLesson].title}
                  </h2>
                  <p>
                    {learnDone === LESSONS.length
                      ? "Review any lesson to earn every star."
                      : LESSONS[nextLesson].summary + "."}
                  </p>
                  <button
                    onClick={() =>
                      learnDone === LESSONS.length
                        ? nav("learn")
                        : setLesson(nextLesson)
                    }
                  >
                    {learnDone === LESSONS.length
                      ? "Open learning hub"
                      : learnDone
                        ? "Continue learning"
                        : "Start lesson"}{" "}
                    <ChevronRight size={15} />
                  </button>
                </div>
              </section>
            </aside>
          </div>
        ) : tab === "explore" ? (
          <Explore
            api={api}
            watchlist={d.watch}
            onWatch={watch}
            onStock={detail}
            watchOnly={route.watch}
            setWatchOnly={(on) => go({ tab: "explore", watch: on })}
            live={live}
          />
        ) : tab === "activity" ? (
          <section className="card padded">
            <h2>
              <History size={20} />
              Transaction history
            </h2>
            <TradeTotals data={d} />
            <TradeLog data={d} />
            {!d.trades.length && (
              <button className="outline" onClick={() => nav("explore")}>
                <Search size={15} />
                Explore stocks
              </button>
            )}
          </section>
        ) : tab === "family" ? (
          <Family
            d={d}
            api={api}
            refresh={refresh}
            childId={route.arg}
            go={go}
            notify={notify}
          />
        ) : (
          <Learn
            userId={d.user.id}
            lesson={lesson}
            setLesson={setLesson}
            progress={d.lessons}
            plan={d.plan}
            api={api}
            onLearning={onLearning}
            mine={mine}
            startStep={route.arg2}
            onStep={(step) =>
              go(
                { tab: "learn", arg: route.arg, arg2: step ? String(step) : null },
                { replace: true },
              )
            }
          />
        )}
        <footer>
          <span>
            <span className="tinyMark">▧</span> Ticker Club
          </span>
          <span>
            {demo ? "Practice account" : "Family account"} ·{" "}
            {d.quoteSource === "sample"
              ? "Sample market data"
              : d.stocks.some((s) => s.price != null)
                ? "Timestamped market prices"
                : "Awaiting market data"}{" "}
            · Virtual money only
            {DEMO && (
              <>
                {" "}
                · Demo saved in this browser ·{" "}
                <button
                  type="button"
                  className="linkButton"
                  onClick={async () =>
                    (await import("demo-backend")).resetDemo()
                  }
                >
                  Reset demo
                </button>
              </>
            )}
          </span>
        </footer>
      </main>
      {route.stock && !modal && (
        <StockDialog
          key={route.stock}
          symbol={route.stock}
          seed={seeds.current.get(route.stock)}
          d={d}
          api={api}
          refresh={refresh}
          close={() => go({ ...readRoute(), stock: null })}
          onWatch={watch}
          notify={notify}
        />
      )}
      {modal && (
        <Modal
          close={() => open("")}
          title={
            modal === "login"
              ? "Sign in"
              : modal === "password"
                ? "Change your " + secretWord
                : "Create family account"
          }
        >
          {err && (
            <p role="alert" className="error">
              {err}
            </p>
          )}
          {modal === "password" ? (
            <form onSubmit={account}>
              <SecretInput
                label={"Current " + secretWord}
                name="current"
                required
                maxLength="256"
                autoComplete="current-password"
                autoFocus
              />
              <SecretInput
                label={"New " + secretWord}
                name="password"
                required
                minLength={d.user.username ? 4 : 8}
                maxLength="256"
                autoComplete="new-password"
                hint={
                  "At least " +
                  (d.user.username ? 4 : 8) +
                  " characters. Pick something only you know."
                }
              />
              <SecretInput
                label={"New " + secretWord + " again"}
                name="again"
                required
                maxLength="256"
                autoComplete="new-password"
              />
              <button disabled={busy} className="primary wide">
                Save new {secretWord}
              </button>
            </form>
          ) : (
          <form onSubmit={account}>
            {modal === "signup" ? (
              <>
                <p>
                  One parent account for the household. You’ll add each child
                  next.
                </p>
                <label>
                  Your name
                  <input
                    name="name"
                    required
                    maxLength="60"
                    autoComplete="given-name"
                  />
                </label>
                <label>
                  Email
                  <input
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                  />
                </label>
              </>
            ) : (
              <label>
                Email or username
                <input
                  name="login"
                  required
                  autoCapitalize="none"
                  spellCheck="false"
                  autoComplete="username"
                />
              </label>
            )}
            <SecretInput
              label={modal === "login" ? "Password or PIN" : "Password"}
              name="password"
              minLength={modal === "login" ? 4 : 8}
              maxLength="256"
              required
              autoComplete={
                modal === "login" ? "current-password" : "new-password"
              }
              hint={modal === "signup" ? "At least 8 characters." : null}
            />
            {modal === "signup" && (
              <>
                <label>
                  Your starting virtual cash ($)
                  <input
                    type="number"
                    min="1"
                    max="10000000"
                    step=".01"
                    name="cash"
                    defaultValue="10000"
                    required
                  />
                  <small>
                    Pretend money for your own practice portfolio. Each child
                    gets their own amount.
                  </small>
                </label>
                {demo && (
                  <p className="formnote">
                    Your lesson progress and watchlist come with you. The
                    practice portfolio and its sample trades stay behind.
                  </p>
                )}
              </>
            )}
            <button disabled={busy} className="primary wide">
              {modal === "login" ? "Sign in" : "Create parent account"}
            </button>
            <button
              type="button"
              className="textbutton"
              onClick={() => open(modal === "login" ? "signup" : "login")}
            >
              {modal === "login"
                ? "Create a family account"
                : "Already registered? Sign in"}
            </button>
            {modal === "login" && (
              <p className="formnote">
                Forgot your PIN? A parent can set a new one in the Family tab.
                Parents: on the computer that runs Ticker Club, use{" "}
                <code>npm run reset-password</code>.
              </p>
            )}
          </form>
          )}
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status" key={toast.id}>
          <Check size={17} />
          {toast.text}
          {toast.action && (
            <a href={toast.action.hash} onClick={() => setToast(null)}>
              {toast.action.label}
            </a>
          )}
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
