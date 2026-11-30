import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Pizza,
  Scale,
  ChartLine,
  Calculator,
  Gauge,
  Newspaper,
  Layers,
  Sprout,
  CalendarClock,
  Ban,
  ArrowLeft,
  ArrowRight,
  Check,
  CircleCheck,
  CircleX,
  RotateCcw,
  Trophy,
  Lightbulb,
  Star,
  BookOpen,
  Shuffle,
} from "lucide-react";
import { money } from "./visuals";
import { LESSON_IDS, PLAN_YEARS } from "./lessonIds";

/* ---------- progress ---------- */
// Older builds kept progress in the browser. Hand it to the server once.
function takeLegacy(userId) {
  try {
    const p = JSON.parse(localStorage.getItem("tc-learn-" + userId) || "null"),
      plan = JSON.parse(localStorage.getItem("tc-plan-" + userId) || "null");
    if (!p && !plan) return null;
    return {
      results: Object.entries(p || {}).map(([lesson, r]) => ({
        lesson,
        score: r?.score,
      })),
      plan: plan && { ...plan, amount: Math.round(plan.amount) },
    };
  } catch {
    return null;
  }
}
function clearLegacy(userId) {
  try {
    localStorage.removeItem("tc-learn-" + userId);
    localStorage.removeItem("tc-plan-" + userId);
  } catch {}
}

/* ---------- helpers ---------- */
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// A trend line with smooth random wiggles. slope = total change as a fraction.
function trend(seed, n, start, slope, noise) {
  const r = rng(seed);
  let e = 0;
  return Array.from({ length: n }, (_, i) => {
    e = e * 0.75 + (r() - 0.5) * noise;
    return +(start * (1 + (slope * i) / (n - 1)) * (1 + e)).toFixed(2);
  });
}
const pct = (v) => (v >= 0 ? "+" : "") + v.toFixed(1) + "%";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function Line({
  data,
  n = data.length,
  domain,
  h = 220,
  color = "#e16c3d",
  dots = [],
  label = "Price chart",
}) {
  const w = 600,
    min = domain ? domain[0] : Math.min(...data),
    max = domain ? domain[1] : Math.max(...data),
    pad = domain ? 0 : (max - min) * 0.15 || 1,
    lo = min - pad,
    hi = max + pad;
  const X = (i) => (n < 2 ? w / 2 : (i / (n - 1)) * w),
    Y = (v) => ((hi - v) / (hi - lo)) * h;
  const d = data
    .map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + "," + Y(v).toFixed(1))
    .join("");
  return (
    <svg
      className="lh-chart"
      viewBox={`-10 -10 ${w + 20} ${h + 20}`}
      role="img"
      aria-label={label}
    >
      {[0, 0.5, 1].map((f) => (
        <line key={f} x1="0" x2={w} y1={f * h} y2={f * h} className="lh-gridline" />
      ))}
      {data.length > 1 && (
        <path
          d={d + `L${X(data.length - 1)},${h}L0,${h}Z`}
          fill={color}
          opacity=".12"
        />
      )}
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth="3.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {dots.map(([i, c]) => (
        <circle
          key={i + c}
          cx={X(i)}
          cy={Y(data[i])}
          r="8"
          fill={c}
          stroke="currentColor"
          strokeWidth="2"
        />
      ))}
    </svg>
  );
}
// A labelled example for the very first chart a learner meets.
function ChartBasics() {
  const data = useMemo(() => trend(11, 36, 20, 0.7, 0.06), []);
  return (
    <figure className="lh-axes">
      <span className="lh-yaxis">Price goes up ↑</span>
      <Line data={data} h={170} label="Example chart: a price line that climbs from left to right" />
      <figcaption>
        <span>Earlier</span>
        <span>Time moves this way →</span>
        <span>Now</span>
      </figcaption>
    </figure>
  );
}
function Stat({ label, value, tone }) {
  return (
    <div className={"lh-stat " + (tone || "")}>
      <small>{label}</small>
      <b>{value}</b>
    </div>
  );
}
function Range({ label, value, set, min, max, step = 1, show }) {
  return (
    <label className="lh-range">
      <span>
        {label} <b>{show ? show(value) : value}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => set(Number(e.target.value))}
      />
    </label>
  );
}

/* ---------- widgets ---------- */
function Ownership() {
  const total = 20,
    [mine, setMine] = useState(4),
    [profit, setProfit] = useState(10000);
  const slice = (i) => {
    const a0 = (i / total) * Math.PI * 2 - Math.PI / 2,
      a1 = ((i + 1) / total) * Math.PI * 2 - Math.PI / 2,
      r = 92;
    return `M100,100 L${100 + r * Math.cos(a0)},${100 + r * Math.sin(a0)} A${r},${r} 0 0 1 ${100 + r * Math.cos(a1)},${100 + r * Math.sin(a1)} Z`;
  };
  return (
    <div className="lh-split">
      <svg viewBox="0 0 200 200" className="lh-pie" aria-label="Company pie">
        {Array.from({ length: total }, (_, i) => (
          <path
            key={i}
            d={slice(i)}
            fill={i < mine ? "#ffa275" : "#fff4d6"}
            stroke="currentColor"
            strokeWidth="1.5"
          />
        ))}
      </svg>
      <div>
        <p className="lh-lead">
          🍋 <b>Sunny Lemonade Co.</b> is split into {total} shares.
        </p>
        <Range
          label="Shares you buy"
          value={mine}
          set={setMine}
          min={0}
          max={total}
        />
        <Range
          label="Company profit this year"
          value={profit}
          set={setProfit}
          min={0}
          max={50000}
          step={1000}
          show={money}
        />
        <div className="lh-stats">
          <Stat label="You own" value={((mine / total) * 100).toFixed(0) + "%"} />
          <Stat
            label="Your slice of profit"
            value={money((mine / total) * profit)}
            tone="good"
          />
        </div>
        <p className="lh-note">
          Real companies have way more slices. Apple has about 15 billion
          shares, so one share is a teeny crumb of the pie!
        </p>
      </div>
    </div>
  );
}

function SupplyDemand() {
  const [b, setB] = useState(5),
    [s, setS] = useState(5),
    [hist, setHist] = useState([20, 20]);
  const price = +(20 * Math.pow(b / s, 0.8)).toFixed(2);
  useEffect(() => {
    setHist((h) => [...h.slice(-29), price]);
  }, [price]);
  const news = (db, ds) => {
    setB((v) => clamp(v + db, 1, 10));
    setS((v) => clamp(v + ds, 1, 10));
  };
  const mood =
    b > s ? "More buyers than sellers — buyers bid the price up."
    : b < s ? "More sellers than buyers — sellers cut the price to find a buyer."
    : "Buyers and sellers are balanced — the price holds steady.";
  return (
    <div>
      <div className="lh-stats">
        <Stat label="🙋 Buyers" value={b} tone="good" />
        <Stat label="🙅 Sellers" value={s} tone="bad" />
        <Stat label="Share price" value={money(price)} />
      </div>
      <Line data={hist} h={150} label="Price reacting to buyers and sellers" />
      <p className="lh-lead">{mood}</p>
      <div className="lh-two">
        <Range label="Buyers" value={b} set={setB} min={1} max={10} />
        <Range label="Sellers" value={s} set={setS} min={1} max={10} />
      </div>
      <p className="lh-note">Or let the news decide:</p>
      <div className="lh-chips">
        <button onClick={() => news(3, -2)}>📱 Hit new product</button>
        <button onClick={() => news(-2, 3)}>🔥 Factory fire</button>
        <button onClick={() => news(1, 0)}>📈 Good sales report</button>
        <button onClick={() => news(-1, 2)}>😟 CEO quits suddenly</button>
        <button
          onClick={() => {
            setB(5);
            setS(5);
          }}
        >
          😐 Quiet day
        </button>
      </div>
    </div>
  );
}

const ROUNDS = [
  { seed: 11, slope: 0.6, noise: 0.08, a: "up" },
  { seed: 4, slope: -0.45, noise: 0.08, a: "down" },
  { seed: 27, slope: 0, noise: 0.12, a: "side" },
  { seed: 8, slope: 0.35, noise: 0.16, a: "up" },
  { seed: 51, slope: -0.3, noise: 0.14, a: "down" },
];
const TREND = { up: "Uptrend ↗", down: "Downtrend ↘", side: "Sideways →" };
function TrendGame() {
  const [i, setI] = useState(0),
    [pick, setPick] = useState(null),
    [score, setScore] = useState(0);
  const done = i >= ROUNDS.length,
    r = ROUNDS[Math.min(i, ROUNDS.length - 1)],
    data = useMemo(() => trend(r.seed, 40, 50, r.slope, r.noise), [r]);
  if (done)
    return (
      <div className="lh-result">
        <Trophy />
        <h3>
          You read {score} of {ROUNDS.length} charts correctly!
        </h3>
        <p>
          {score >= 4
            ? "Sharp eyes, chart reader."
            : "Tip: compare the start and end, then check if the bumps are climbing or sinking."}
        </p>
        <button
          className="outline"
          onClick={() => {
            setI(0);
            setScore(0);
            setPick(null);
          }}
        >
          <RotateCcw size={15} /> Play again
        </button>
      </div>
    );
  return (
    <div>
      <p className="lh-lead">
        Chart {i + 1} of {ROUNDS.length}: which way is this stock trending?
      </p>
      <Line
        data={data}
        color={pick ? (r.a === "up" ? "#37876a" : r.a === "down" ? "#cc5b46" : "#4c6fb0") : "currentColor"}
        label="Mystery stock chart"
      />
      <div className="lh-chips">
        {Object.entries(TREND).map(([k, v]) => (
          <button
            key={k}
            disabled={!!pick}
            className={pick && k === r.a ? "right" : pick === k ? "wrong" : ""}
            onClick={() => {
              setPick(k);
              if (k === r.a) setScore((s) => s + 1);
            }}
          >
            {v}
          </button>
        ))}
      </div>
      {pick && (
        <div className={"lh-feedback " + (pick === r.a ? "good" : "bad")}>
          {pick === r.a ? <CircleCheck /> : <CircleX />}
          <span>
            {pick === r.a ? "Correct! " : "Not quite — it's a " + TREND[r.a] + ". "}
            {r.a === "up"
              ? "The highs and lows keep stepping higher."
              : r.a === "down"
                ? "The highs and lows keep stepping lower."
                : "It bounces in a band without really going anywhere."}
          </span>
          <button
            className="primary"
            onClick={() => {
              setI(i + 1);
              setPick(null);
            }}
          >
            Next <ArrowRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

function ZoomOut() {
  const all = useMemo(() => {
    const base = trend(90, 1260, 40, 2, 0.06);
    // a sharp dip in the final three weeks
    return base.map((v, i) => (i > 1245 ? +(v * (1 - (i - 1245) * 0.007)).toFixed(2) : v));
  }, []);
  const views = { "1 month": 21, "1 year": 252, "5 years": 1260 },
    [view, setView] = useState("1 month"),
    data = all.slice(-views[view]),
    change = (data.at(-1) / data[0] - 1) * 100;
  return (
    <div>
      <div className="lh-tabs">
        {Object.keys(views).map((v) => (
          <button key={v} className={view === v ? "on" : ""} onClick={() => setView(v)}>
            {v}
          </button>
        ))}
      </div>
      <Line data={data} color={change < 0 ? "#cc5b46" : "#37876a"} label={"Stock over " + view} />
      <div className="lh-stats">
        <Stat label={"Change over " + view} value={pct(change)} tone={change < 0 ? "bad" : "good"} />
        <Stat label="Price now" value={money(data.at(-1))} />
      </div>
      <p className="lh-lead">
        {view === "1 month"
          ? "Yikes — it's dropping! Should you panic? Try zooming out."
          : view === "1 year"
            ? "Over a year, the recent drop looks smaller."
            : "Over five years, that scary drop is a small wiggle in a big climb."}
      </p>
    </div>
  );
}

function Valuation() {
  const [price, setPrice] = useState(50),
    [eps, setEps] = useState(5),
    [shares, setShares] = useState(100);
  const pe = price / eps,
    verdict =
      pe < 12
        ? ["Low P/E", "Cheap for its profit — or people expect trouble ahead."]
        : pe <= 25
          ? ["Middle P/E", "A typical price for its profit."]
          : ["High P/E", "Pricey for today's profit — people expect fast growth."];
  return (
    <div>
      <div className="lh-chips">
        <button onClick={() => { setPrice(50); setEps(5); setShares(100); }}>🧃 Zippy Juice</button>
        <button onClick={() => { setPrice(90); setEps(3); setShares(40); }}>🚀 Fizz Rocket</button>
        <button onClick={() => { setPrice(12); setEps(2); setShares(500); }}>🥤 Plain Soda</button>
      </div>
      <Range label="Share price" value={price} set={setPrice} min={5} max={200} show={money} />
      <Range label="Yearly profit per share (EPS)" value={eps} set={setEps} min={0.5} max={20} step={0.5} show={money} />
      <Range label="Number of shares" value={shares} set={setShares} min={10} max={1000} step={10} show={(v) => v + " million"} />
      <div className="lh-stats">
        <Stat
          label="Market cap (price × shares)"
          value={money(price * shares * 1e6).replace(/\.00$/, "")}
        />
        <Stat label="P/E (price ÷ EPS)" value={pe.toFixed(1)} tone={pe > 25 ? "bad" : pe < 12 ? "good" : ""} />
        <Stat label="Total yearly profit" value={money(eps * shares * 1e6).replace(/\.00$/, "")} />
      </div>
      <div className="lh-feedback info">
        <Lightbulb />
        <span>
          <b>{verdict[0]}:</b> you pay {money(pe)} for every $1 of profit the
          company makes in a year. {verdict[1]}
        </span>
      </div>
    </div>
  );
}

function Volatility() {
  const [wild, setWild] = useState(6);
  const base = useMemo(() => trend(3, 60, 50, 0.3, 0.02), []),
    shake = useMemo(() => {
      const r = rng(77);
      let e = 0;
      return base.map((_, i) => {
        e = e * 0.4 + (r() - 0.5);
        return i === 0 || i === base.length - 1 ? 0 : e;
      });
    }, [base]);
  const data = base.map((v, i) => +(v * (1 + shake[i] * wild * 0.06)).toFixed(2));
  let drop = 0;
  for (let i = 1; i < data.length; i++) drop = Math.min(drop, (data[i] / data[i - 1] - 1) * 100);
  const peak = Math.max(...data), low = Math.min(...data);
  return (
    <div>
      <Range label="How wild is the ride?" value={wild} set={setWild} min={0} max={10} show={(v) => (v < 3 ? "😌 calm" : v < 7 ? "😬 bumpy" : "🎢 wild")} />
      <Line data={data} domain={[20, 100]} color={wild > 6 ? "#cc5b46" : "#4c6fb0"} label="Volatile stock" />
      <div className="lh-stats">
        <Stat label="Start → finish" value={money(data[0]) + " → " + money(data.at(-1))} />
        <Stat label="Worst single day" value={pct(drop)} tone="bad" />
        <Stat label="Highest vs lowest" value={money(low) + " – " + money(peak)} />
      </div>
      <p className="lh-lead">
        Same start, same finish — but a wild stock is much harder to hold onto.
        Big swings scare people into selling at the worst time.
      </p>
    </div>
  );
}

const HEADLINES = [
  { h: "Snack Shack's sales jumped 30% after launching a new spicy chip.", a: "good", why: "More sales usually means more profit." },
  { h: "ByteBox's CEO wore a funny hat at a conference.", a: "meh", why: "Fun, but it doesn't change how much money the company makes." },
  { h: "PixelPlay's biggest game is delayed by a whole year.", a: "bad", why: "A delay pushes back the money that game would have earned." },
  { h: "Happy Paws opens 200 new pet clinics across the country.", a: "good", why: "More locations can mean more customers — if they're run well." },
  { h: "SunSpark is sued for selling faulty solar panels.", a: "bad", why: "Lawsuits cost money and can scare customers away." },
  { h: "An influencer says Piggy Bank Co. stock will 'definitely triple'.", a: "meh", why: "An opinion isn't news about the business. Hype is a warning sign." },
];
function Headlines() {
  const [ans, setAns] = useState({});
  const right = HEADLINES.filter((x, i) => ans[i] === x.a).length,
    count = Object.keys(ans).length;
  return (
    <div className="lh-list">
      {HEADLINES.map((x, i) => (
        <div className="lh-item" key={i}>
          <p>
            <Newspaper size={16} /> “{x.h}”
          </p>
          <div className="lh-chips small">
            {[["good", "👍 Good for business"], ["bad", "👎 Bad for business"], ["meh", "🤷 Doesn't matter much"]].map(([k, v]) => (
              <button
                key={k}
                disabled={ans[i] != null}
                className={ans[i] != null && k === x.a ? "right" : ans[i] === k ? "wrong" : ""}
                onClick={() => setAns({ ...ans, [i]: k })}
              >
                {v}
              </button>
            ))}
          </div>
          {ans[i] != null && <small className="lh-why">{x.why}</small>}
        </div>
      ))}
      {count === HEADLINES.length && (
        <div className="lh-feedback info">
          <Trophy />
          <span>
            You sorted {right} of {HEADLINES.length} headlines correctly. The
            question to always ask: <b>does this change how much money the company will make?</b>
          </span>
        </div>
      )}
    </div>
  );
}

const FIRMS = [
  { id: "tech", name: "ByteBox", what: "Computer chips", e: "💻" },
  { id: "food", name: "Snack Shack", what: "Snacks", e: "🍿" },
  { id: "energy", name: "SunSpark", what: "Solar power", e: "☀️" },
  { id: "health", name: "Happy Paws", what: "Pet clinics", e: "🐾" },
  { id: "fun", name: "PixelPlay", what: "Video games", e: "🎮" },
  { id: "bank", name: "Piggy Bank Co.", what: "Banking", e: "🏦" },
];
const EVENTS = [
  { t: "Chip shortage! Computer makers can't get parts.", r: { tech: -45, food: 6, energy: 4, health: 8, fun: -10, bank: 5 } },
  { t: "A blockbuster game launches and breaks records.", r: { tech: 12, food: 3, energy: 2, health: 5, fun: 70, bank: 4 } },
  { t: "Sunny summer and a new solar-energy law.", r: { tech: 5, food: 8, energy: 55, health: 4, fun: 2, bank: 6 } },
  { t: "Snack recall: a batch of chips made people sick.", r: { tech: 7, food: -50, energy: 5, health: 6, fun: 8, bank: 3 } },
  { t: "Interest rates jump. Banks cheer, others wobble.", r: { tech: -12, food: -3, energy: -8, health: 2, fun: -9, bank: 25 } },
  { t: "Pet adoption boom!", r: { tech: 4, food: 5, energy: 3, health: 40, fun: 6, bank: 4 } },
  { t: "Recession: people spend less on almost everything.", r: { tech: -25, food: -5, energy: -15, health: -4, fun: -30, bank: -20 } },
  { t: "A calm year — most businesses grow a little.", r: { tech: 10, food: 6, energy: 7, health: 8, fun: 9, bank: 7 } },
  { t: "SunSpark's factory floods and closes for months.", r: { tech: 6, food: 5, energy: -60, health: 7, fun: 5, bank: 4 } },
];
function Diversify() {
  const [pick, setPick] = useState(["fun"]),
    [ev, setEv] = useState(null),
    [log, setLog] = useState([]);
  const each = pick.length ? 1000 / pick.length : 0;
  const run = () => {
    let i;
    do i = Math.floor(Math.random() * EVENTS.length);
    while (i === ev && EVENTS.length > 1);
    const ret = pick.reduce((s, id) => s + each * (EVENTS[i].r[id] / 100), 0);
    setEv(i);
    setLog((l) => [{ n: pick.length, ret }, ...l].slice(0, 8));
  };
  const total = ev == null ? null : pick.reduce((s, id) => s + each * (1 + EVENTS[ev].r[id] / 100), 0);
  return (
    <div>
      <p className="lh-lead">Pick the companies to split your $1,000 between:</p>
      <div className="lh-firms">
        {FIRMS.map((f) => {
          const on = pick.includes(f.id);
          return (
            <button
              key={f.id}
              className={on ? "on" : ""}
              aria-pressed={on}
              onClick={() => {
                setEv(null);
                setPick(on ? pick.filter((x) => x !== f.id) : [...pick, f.id]);
              }}
            >
              <span>{f.e}</span>
              <b>{f.name}</b>
              <small>{f.what}</small>
              {ev != null && on && (
                <em className={EVENTS[ev].r[f.id] < 0 ? "negative" : "positive"}>{pct(EVENTS[ev].r[f.id])}</em>
              )}
            </button>
          );
        })}
      </div>
      <button className="primary" disabled={!pick.length} onClick={run}>
        <Shuffle size={16} /> Play one year
      </button>
      {ev != null && (
        <div className={"lh-feedback " + (total < 1000 ? "bad" : "good")}>
          <Newspaper />
          <span>
            <b>{EVENTS[ev].t}</b> Your $1,000 is now <b>{money(total)}</b> ({pct((total / 1000 - 1) * 100)}).
          </span>
        </div>
      )}
      {log.length > 1 && (
        <div className="lh-log">
          <small>Recent years</small>
          {log.map((l, i) => (
            <span key={i} className={l.ret < 0 ? "negative" : "positive"}>
              {l.n} {l.n === 1 ? "company" : "companies"}: {pct(l.ret / 10)}
            </span>
          ))}
        </div>
      )}
      <p className="lh-note">
        Try owning just one company a few times, then all six. Which gives you a smoother ride?
      </p>
    </div>
  );
}

function Compound() {
  const [start, setStart] = useState(100),
    [monthly, setMonthly] = useState(20),
    [years, setYears] = useState(20),
    [rate, setRate] = useState(7);
  const rows = useMemo(() => {
    let bal = start, put = start;
    const out = [];
    for (let y = 1; y <= years; y++) {
      for (let m = 0; m < 12; m++) {
        bal = bal * (1 + rate / 100 / 12) + monthly;
        put += monthly;
      }
      out.push({ bal, put });
    }
    return out;
  }, [start, monthly, years, rate]);
  const last = rows.at(-1),
    max = Math.max(...rows.map((r) => r.bal), 1),
    bw = 600 / rows.length;
  return (
    <div>
      <div className="lh-two">
        <Range label="Starting money" value={start} set={setStart} min={0} max={1000} step={50} show={money} />
        <Range label="Added each month" value={monthly} set={setMonthly} min={0} max={100} step={5} show={money} />
        <Range label="Years invested" value={years} set={setYears} min={1} max={50} />
        <div className="lh-range">
          <span>Yearly growth</span>
          <div className="lh-tabs">
            {[[0, "Piggy bank 0%"], [4, "4%"], [7, "7%"], [10, "10%"]].map(([v, l]) => (
              <button key={v} className={rate === v ? "on" : ""} onClick={() => setRate(v)}>
                {l}
              </button>
            ))}
          </div>
        </div>
      </div>
      <svg className="lh-chart" viewBox="-10 -10 620 240" role="img" aria-label="Savings growing over time">
        {rows.map((r, i) => {
          const hb = (r.bal / max) * 220, hp = (r.put / max) * 220;
          return (
            <g key={i}>
              <rect x={i * bw + 1} width={Math.max(bw - 2, 1)} y={220 - hb} height={hb - hp} fill="#ffa275" />
              <rect x={i * bw + 1} width={Math.max(bw - 2, 1)} y={220 - hp} height={hp} fill="#bde4cb" />
            </g>
          );
        })}
        <line x1="0" x2="600" y1="220" y2="220" stroke="currentColor" strokeWidth="2" />
      </svg>
      <div className="lh-legend">
        <span><i style={{ background: "#bde4cb" }} /> Money you put in</span>
        <span><i style={{ background: "#ffa275" }} /> Growth on top</span>
      </div>
      <div className="lh-stats">
        <Stat label="You put in" value={money(last.put)} />
        <Stat label="Growth earned" value={money(last.bal - last.put)} tone="good" />
        <Stat label={"Total after " + years + " yrs"} value={money(last.bal)} />
      </div>
    </div>
  );
}

const READY = [
  "I have some savings set aside for emergencies first.",
  "I won't need this money for at least 5 years.",
  "I can explain what the company (or fund) does and how it makes money.",
  "I'm following my own plan — not a hot tip or a viral video.",
  "I'd be okay if this investment dropped 30% for a while.",
  "This is my own money, not borrowed.",
];
function ReadyCheck() {
  const [on, setOn] = useState([]);
  const n = on.length;
  return (
    <div>
      <div className="lh-list">
        {READY.map((t, i) => (
          <label className="lh-check" key={i}>
            <input
              type="checkbox"
              checked={on.includes(i)}
              onChange={() => setOn(on.includes(i) ? on.filter((x) => x !== i) : [...on, i])}
            />
            <span>{t}</span>
          </label>
        ))}
      </div>
      <div className="lh-meter" aria-hidden="true">
        <i style={{ width: (n / READY.length) * 100 + "%", background: n === READY.length ? "#37876a" : n >= 4 ? "#e3b341" : "#cc5b46" }} />
      </div>
      <div className={"lh-feedback " + (n === READY.length ? "good" : "bad")}>
        {n === READY.length ? <CircleCheck /> : <Ban />}
        <span>
          {n === READY.length
            ? "Green light! You're ready to invest with a plan."
            : `${READY.length - n} box${READY.length - n === 1 ? "" : "es"} left. Not ready yet — and that's okay! Fix those first; the market will still be there.`}
        </span>
      </div>
    </div>
  );
}

const PATHS = [
  [50, 46, 41, 44, 38, 35, 40, 47, 45, 52, 49, 55],
  [40, 43, 45, 48, 47, 52, 55, 58, 57, 61, 64, 66],
  [60, 62, 55, 58, 50, 53, 57, 52, 56, 59, 54, 58],
  [45, 49, 53, 50, 44, 39, 42, 46, 51, 48, 53, 57],
];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function TimingGame() {
  const [p, setP] = useState(0),
    [m, setM] = useState(0),
    [buy, setBuy] = useState(null);
  const path = PATHS[p],
    end = path.at(-1),
    yours = buy == null ? 0 : 1200 / path[buy],
    dca = path.reduce((s, v) => s + 100 / v, 0),
    best = Math.min(...path);
  const reset = () => {
    setP((p + 1) % PATHS.length);
    setM(0);
    setBuy(null);
  };
  return (
    <div>
      <p className="lh-lead">
        You have <b>$1,200</b> to invest this year. Each month you see the new
        price. Invest it all at once — but when?
      </p>
      <Line
        data={buy == null ? path.slice(0, m + 1) : path}
        n={12}
        domain={[30, 70]}
        dots={buy == null ? [[m, "#ffa275"]] : [[buy, "#ffa275"]]}
        label="Price this year"
      />
      <div className="lh-months">
        {MONTHS.map((x, i) => (
          <span key={x} className={i === m && buy == null ? "on" : ""}>
            {x}
          </span>
        ))}
      </div>
      {buy == null ? (
        <div className="lh-chips">
          <span className="lh-price">
            {MONTHS[m]} price: <b>{money(path[m])}</b>
          </span>
          <button className="primary" onClick={() => setBuy(m)}>
            Invest all now
          </button>
          {m < 11 && <button onClick={() => setM(m + 1)}>Wait a month ›</button>}
        </div>
      ) : (
        <>
          <div className="lh-stats">
            <Stat label={"You: all-in, " + MONTHS[buy]} value={money(yours * end)} tone={yours >= dca ? "good" : ""} />
            <Stat label="$100 every month" value={money(dca * end)} tone={dca > yours ? "good" : ""} />
            <Stat label="Perfect hindsight" value={money((1200 / best) * end)} />
          </div>
          <div className="lh-feedback info">
            <Lightbulb />
            <span>
              {yours > dca * 1.02
                ? "Nice timing! But could you have known that in advance? Most people can't — not even pros."
                : yours < dca * 0.98
                  ? "Investing a little every month beat your timing this time. Steady investing doesn't need to guess."
                  : "Almost the same as investing a little every month — without the stress of guessing."}
            </span>
            <button className="outline" onClick={reset}>
              <RotateCcw size={15} /> New year
            </button>
          </div>
        </>
      )}
    </div>
  );
}

const SCENARIOS = [
  { t: "You got $50 for your birthday and you're buying a bike next month.", a: "stop", why: "Money you need soon shouldn't be in stocks. A dip right before you need it could leave you short." },
  { t: "You have emergency savings and want to put $20 a month into an index fund for 10 years.", a: "go", why: "Long time, steady amount, spread out over many companies — that's a solid plan." },
  { t: "A video says a tiny company will “go to the moon” this week. It's already up 300%.", a: "stop", why: "Hype + a huge jump already = big risk of buying at the top. That's FOMO talking." },
  { t: "You love a game company, but you have no idea how it actually makes money.", a: "wait", why: "Liking a product isn't enough. Research how it earns money first." },
  { t: "Your cousin offers to lend you $100 so you can buy a hot stock.", a: "stop", why: "Never invest borrowed money. If it drops, you still owe the full $100." },
  { t: "The whole market dropped 12%. You're investing for 8+ years and your companies are still healthy.", a: "go", why: "Your plan hasn't changed. Steady investors keep buying — stocks are on sale." },
  { t: "You lost $30 on a trade and want to win it back fast with a risky stock.", a: "stop", why: "Chasing losses leads to bigger, riskier bets. Take a breath and stick to your plan." },
  { t: "You read a company's facts, understand its products, and it fits your long-term plan.", a: "go", why: "You did the homework, and it fits your plan. That's investing, not gambling." },
];
const LIGHTS = { go: "🟢 Invest", wait: "🟡 Wait & research", stop: "🔴 Don't invest" };
function Scenarios() {
  const [i, setI] = useState(0),
    [pick, setPick] = useState(null),
    [score, setScore] = useState(0);
  if (i >= SCENARIOS.length)
    return (
      <div className="lh-result">
        <Trophy />
        <h3>
          {score} of {SCENARIOS.length} smart calls!
        </h3>
        <p>Knowing when <i>not</i> to invest is one of the most valuable investing skills.</p>
        <button className="outline" onClick={() => { setI(0); setScore(0); setPick(null); }}>
          <RotateCcw size={15} /> Try again
        </button>
      </div>
    );
  const s = SCENARIOS[i];
  return (
    <div>
      <div className="lh-scenario">
        <small>Situation {i + 1} of {SCENARIOS.length}</small>
        <p>{s.t}</p>
      </div>
      <div className="lh-chips">
        {Object.entries(LIGHTS).map(([k, v]) => (
          <button
            key={k}
            disabled={!!pick}
            className={pick && k === s.a ? "right" : pick === k ? "wrong" : ""}
            onClick={() => {
              setPick(k);
              if (k === s.a) setScore(score + 1);
            }}
          >
            {v}
          </button>
        ))}
      </div>
      {pick && (
        <div className={"lh-feedback " + (pick === s.a ? "good" : "bad")}>
          {pick === s.a ? <CircleCheck /> : <CircleX />}
          <span>
            <b>{pick === s.a ? "Good call. " : "Best answer: " + LIGHTS[s.a] + ". "}</b>
            {s.why}
          </span>
          <button className="primary" onClick={() => { setI(i + 1); setPick(null); }}>
            Next <ArrowRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

const COASTER = [100, 104, 97, 84, 72, 65, 71, 68, 77, 86, 93, 101, 109, 116];
const HEADS = [
  "All calm on the market.",
  "Stocks inch higher.",
  "Some worry about the economy.",
  "Stocks slide for a third week!",
  "PANIC: “Is this the big crash?”",
  "Worst month in years. Everyone's selling.",
  "Small bounce. Is the worst over?",
  "Still shaky. Experts disagree.",
  "Recovery begins?",
  "Climbing back steadily.",
  "Feeling better about the economy.",
  "Back to where it started!",
  "New highs!",
  "Bull market cheers.",
];
function Coaster() {
  const [t, setT] = useState(0),
    [sh, setSh] = useState(10),
    [cash, setCash] = useState(300),
    [log, setLog] = useState([]);
  const p = COASTER[t],
    done = t === COASTER.length - 1,
    value = sh * p + cash,
    held = 10 * COASTER.at(-1) + 300;
  const step = (kind) => {
    let s = sh, c = cash;
    if (kind === "sell") { c += s * p; s = 0; }
    if (kind === "buy") { s += 100 / p; c -= 100; }
    if (kind === "back") { s += c / p; c = 0; }
    setSh(s);
    setCash(c);
    if (kind !== "hold") setLog([...log, { t, kind }]);
    setT(t + 1);
  };
  const drop = (p / 104 - 1) * 100;
  return (
    <div>
      <div className="lh-scenario">
        <small>Month {t + 1} of {COASTER.length}</small>
        <p>📰 {HEADS[t]}</p>
      </div>
      <Line
        data={COASTER.slice(0, t + 1)}
        n={COASTER.length}
        domain={[55, 125]}
        color={p < 100 ? "#cc5b46" : "#37876a"}
        dots={log.map((l) => [l.t, l.kind === "sell" ? "#cc5b46" : "#37876a"])}
        label="Market roller coaster"
      />
      <div className="lh-stats">
        <Stat label="Price" value={money(p)} tone={drop < -15 ? "bad" : ""} />
        <Stat label="Shares" value={sh.toFixed(1)} />
        <Stat label="Cash" value={money(cash)} />
        <Stat label="Total" value={money(value)} tone={value >= 1300 ? "good" : "bad"} />
      </div>
      {!done ? (
        <div className="lh-chips">
          <button onClick={() => step("hold")}>✋ Hold</button>
          {sh > 0 && <button onClick={() => step("sell")}>😱 Sell everything</button>}
          {cash >= 100 && <button onClick={() => step("buy")}>🛒 Buy $100 more</button>}
          {sh === 0 && cash > 0 && <button onClick={() => step("back")}>↩️ Buy back in</button>}
        </div>
      ) : (
        <div className={"lh-feedback " + (value >= held - 1 ? "good" : "bad")}>
          {value >= held - 1 ? <CircleCheck /> : <CircleX />}
          <span>
            You finished with <b>{money(value)}</b>. Just holding the whole time
            would give <b>{money(held)}</b>.{" "}
            {value > held + 1
              ? "Buying during the scary part paid off — stocks were on sale!"
              : value >= held - 1
                ? "Staying calm worked. Doing nothing is sometimes the bravest move."
                : "Selling in a panic locked in the losses, and the recovery happened without you."}
          </span>
          <button className="outline" onClick={() => { setT(0); setSh(10); setCash(300); setLog([]); }}>
            <RotateCcw size={15} /> Ride again
          </button>
        </div>
      )}
    </div>
  );
}

const RULES = [
  "I only invest money I won't need for 5+ years.",
  "I invest a set amount on a schedule.",
  "I research a company before buying.",
  "I don't buy because of hype or FOMO.",
  "I won't panic-sell when prices drop.",
  "I spread my money across many companies.",
  "I check my investments monthly, not every hour.",
];
const DEFAULT_PLAN = { goal: "", years: "10+", amount: 20, rules: [0, 1, 4] };
function Plan({ plan: saved, savePlan }) {
  const [plan, setPlan] = useState(() => {
      const { at, ...p } = saved || DEFAULT_PLAN;
      return p;
    }),
    [status, setStatus] = useState(saved ? "Saved" : ""),
    first = useRef(true),
    pending = useRef(null);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setStatus("Saving…");
    pending.current = plan;
    const t = setTimeout(() => {
      pending.current = null;
      savePlan(plan)
        .then(() => setStatus("Saved"))
        .catch(() => setStatus("Couldn't save — try again"));
    }, 600);
    return () => clearTimeout(t);
  }, [plan]);
  // Leaving the step before the delay ends still saves the latest edit.
  useEffect(() => () => pending.current && savePlan(pending.current).catch(() => {}), []);
  const set = (p) => setPlan({ ...plan, ...p });
  return (
    <div className="lh-plan">
      <div>
        <label className="lh-field">
          My goal
          <input value={plan.goal} maxLength={80} placeholder="e.g. college, first car, my own business" onChange={(e) => set({ goal: e.target.value })} />
        </label>
        <label className="lh-field">
          How long until I need it?
          <div className="lh-tabs">
            {PLAN_YEARS.map((y) => (
              <button type="button" key={y} className={plan.years === y ? "on" : ""} onClick={() => set({ years: y })}>{y}</button>
            ))}
          </div>
        </label>
        <Range label="I'll invest each month" value={plan.amount} set={(v) => set({ amount: v })} min={5} max={200} step={5} show={money} />
        <p className="lh-note">My rules:</p>
        {RULES.map((r, i) => (
          <label className="lh-check" key={i}>
            <input type="checkbox" checked={plan.rules.includes(i)} onChange={() => set({ rules: plan.rules.includes(i) ? plan.rules.filter((x) => x !== i) : [...plan.rules, i] })} />
            <span>{r}</span>
          </label>
        ))}
      </div>
      <div className="lh-card">
        <small>MY INVESTING PLAN</small>
        <h3>{plan.goal || "My future goal"}</h3>
        <p>
          {money(plan.amount)} a month · need it in {plan.years}
        </p>
        {plan.years === "1–3 yrs" && (
          <p className="lh-warn">⚠️ Money needed in under 3 years is usually safer in a savings account than in stocks.</p>
        )}
        <ul>
          {[...plan.rules].sort((a, b) => a - b).map((i) => (
            <li key={i}><Check size={14} /> {RULES[i]}</li>
          ))}
        </ul>
        <small>{status || "Not saved yet"}</small>
      </div>
    </div>
  );
}

/* ---------- lessons ---------- */
export const PLAN_RULE_TEXT = RULES;
export const LESSONS = [
  {
    id: "stock",
    group: "Basics",
    title: "What is a stock?",
    summary: "Own a slice of a real business",
    icon: Pizza,
    tint: "#ffe0c6",
    steps: [
      { t: "Owning a piece of a business", p: ["A company is a business that makes or sells something — sneakers, games, apps, snacks.", "Big companies split their ownership into millions of tiny pieces called shares (or stock). When you buy a share, you become a part-owner of that business!"], key: "One share = one tiny slice of ownership." },
      { t: "Slice the lemonade stand", p: ["Move the sliders to see how much of the company you own — and how much of its profit is yours."], w: Ownership },
      { t: "Why do companies sell shares?", p: ["Companies sell shares to raise money to grow: open new stores, build factories, hire people.", "Shares are bought and sold on a stock exchange (like the NYSE or Nasdaq) — a giant marketplace. Each company has a short ticker symbol, like AAPL for Apple or NKE for Nike."] },
      { t: "Two ways to earn — and one way to lose", p: ["1️⃣ Growth: sell your share later for more than you paid.", "2️⃣ Dividends: some companies share part of their profit with owners in cash.", "⚠️ Risk: prices can also go down, and you could sell for less than you paid. That's why we learn before we invest!"], key: "Stocks can go up AND down. Nothing is guaranteed." },
    ],
    quiz: [
      { q: "What do you own when you buy one share?", a: ["A loan to the company's boss", "A tiny piece of the company", "A coupon for free products", "The company's building"], c: 1, why: "A share is a slice of ownership in the whole business." },
      { q: "Why might a company sell shares?", a: ["Because it's required every year", "To make its products cheaper", "To raise money to grow", "To pay its taxes"], c: 2, why: "Selling shares gives the company money to expand." },
      { q: "Which is a way investors can make money from stocks?", a: ["Selling for more than they paid", "Shares never lose value", "Guaranteed interest every week", "The company mails free products"], c: 0, why: "Growth (selling higher) and dividends are the two main ways. There are no guarantees." },
    ],
  },
  {
    id: "prices",
    group: "Basics",
    title: "Why do prices move?",
    summary: "Buyers, sellers and a giant auction",
    icon: Scale,
    tint: "#d9dfed",
    steps: [
      { t: "The market is a giant auction", p: ["A stock's price is simply the last price that a buyer and a seller agreed on.", "Millions of people trade every day, so the price changes all day long."], key: "Price = what someone was willing to pay a moment ago." },
      { t: "Be the market", p: ["Change the number of buyers and sellers — or tap a news headline — and watch the price react."], w: SupplyDemand },
      { t: "What makes people buy or sell?", p: ["People BUY when they expect a company to earn more money in the future: great sales, popular new products, more customers.", "People SELL when they expect trouble: falling sales, scandals, a slowing economy.", "Surprise! A company can report good news and its price can still drop — if everyone expected even better news."], key: "Prices move on expectations about the future." },
    ],
    quiz: [
      { q: "Way more people want to buy a stock than sell it. What usually happens?", a: ["The price goes down", "The price goes up", "Nothing changes", "The stock closes"], c: 1, why: "When buyers compete for few shares, they bid the price higher." },
      { q: "A company's profit grew, but much less than everyone expected. The price might…", a: ["Have to go up", "Never change", "Drop, because expectations weren't met", "Double for sure"], c: 2, why: "Prices react to how results compare to what people expected." },
      { q: "Who sets a stock's price?", a: ["The government", "The company's CEO", "Buyers and sellers trading", "It's fixed once a year"], c: 2, why: "The price comes from trades between buyers and sellers." },
    ],
  },
  {
    id: "charts",
    group: "Reading the market",
    title: "Reading a price chart",
    summary: "Spot trends like a pro",
    icon: ChartLine,
    tint: "#dceedd",
    steps: [
      { t: "How a chart works", p: ["A price chart shows a stock's price over time. Time moves left → right. Price goes bottom → top.", "A line climbing to the right means the price rose. Falling to the right means it dropped."], w: ChartBasics, passive: true },
      { t: "Highs, lows and trends", p: ["📈 Uptrend: each high and each low is higher than the last — like climbing stairs.", "📉 Downtrend: highs and lows keep getting lower — like walking down stairs.", "➡️ Sideways: the price bounces around inside a band."], key: "Look at the bumps, not just one day." },
      { t: "Chart detective", p: ["Can you read the trend? Five mystery charts — pick the direction."], w: TrendGame },
      { t: "Zoom out before you freak out", p: ["A chart looks very different depending on how much time it shows. Try each view."], w: ZoomOut },
      { t: "Charts show the past", p: ["A chart tells you what already happened. It can't promise what happens next — trends can change any day.", "Use charts to understand a stock's story, then check the business behind it."], key: "Past performance doesn't guarantee future results." },
    ],
    quiz: [
      { q: "Higher highs and higher lows describe a…", a: ["Downtrend", "Sideways market", "Uptrend", "Crash"], c: 2, why: "Steps climbing upward = uptrend." },
      { q: "A stock fell 10% this month but is up 80% over five years. Best description?", a: ["A short dip in a long uptrend", "A total disaster", "A downtrend for 5 years", "A company going bankrupt"], c: 0, why: "Zooming out shows the bigger picture." },
      { q: "Does a rising chart guarantee the price will keep rising?", a: ["Yes, always", "Only if the line is green", "No — charts show the past", "Yes, for at least a year"], c: 2, why: "Trends can change at any time." },
    ],
  },
  {
    id: "numbers",
    group: "Reading the market",
    title: "Numbers that matter",
    summary: "Market cap, profit and the P/E ratio",
    icon: Calculator,
    tint: "#fff1b8",
    steps: [
      { t: "Look under the hood", p: ["💵 Revenue (sales): all the money coming in from customers.", "🧾 Profit (earnings): what's left after paying all the costs.", "🏷️ Market cap: share price × number of shares. It's the price tag on the whole company."], key: "A $500 share isn't automatically 'more expensive' than a $20 share." },
      { t: "The P/E ratio", p: ["P/E = share price ÷ yearly profit per share (EPS).", "It tells you how many dollars you pay for each $1 of profit the company makes in a year.", "High P/E: people expect fast growth (or it's overpriced). Low P/E: it could be a bargain — or people expect trouble. Compare it to similar companies."] },
      { t: "Lemonade stand calculator", p: ["Try the three drink companies, then move the sliders yourself."], w: Valuation },
      { t: "Try it in Ticker Club", p: ["In Explore, every company shows its market cap. Sort by size to see the biggest businesses in the country.", "Ask: How does this company make money? Is it growing? Is the price fair for the profit?"] },
    ],
    quiz: [
      { q: "Market cap equals…", a: ["Price × number of shares", "Profit − costs", "Price ÷ profit", "Number of employees"], c: 0, why: "It's the total value of all the company's shares." },
      { q: "A stock costs $40 and earns $4 per share each year. What's its P/E?", a: ["4", "10", "40", "160"], c: 1, why: "$40 ÷ $4 = 10. You pay $10 for each $1 of profit." },
      { q: "Stock A costs $500, Stock B costs $20. Which is cheaper?", a: ["Stock B, obviously", "Stock A", "You can't tell from price alone", "They're equal"], c: 2, why: "You need profit and share count too — that's what P/E and market cap are for." },
    ],
  },
  {
    id: "mood",
    group: "Reading the market",
    title: "Reading the market's mood",
    summary: "Bulls, bears and wild rides",
    icon: Gauge,
    tint: "#ffd6d0",
    steps: [
      { t: "Meet the market", p: ["An index is a basket that tracks lots of companies at once. The S&P 500 tracks 500 big US companies.", "It works like a thermometer for the whole market. When the news says “the market is up today”, it usually means an index went up."] },
      { t: "Bulls and bears", p: ["🐂 Bull market: prices rise for a long time and people feel confident. (A bull swings its horns up.)", "🐻 Bear market: prices fall 20% or more from their high and people feel scared. (A bear swipes its paws down.)", "Both are normal. Historically, the US market has recovered from every bear market so far — though some recoveries took years."], key: "Bear markets are normal, not the end of the world." },
      { t: "Calm vs. wild", p: ["Volatility means how much and how fast a price swings. Drag the slider to make the ride wilder."], w: Volatility },
      { t: "Fear and greed", p: ["When everyone is greedy and excited, prices can climb higher than the businesses are worth.", "When everyone is scared, good companies can go on sale.", "Famous investor Warren Buffett says: “Be fearful when others are greedy, and greedy when others are fearful.”"], key: "The crowd's mood is a clue — not an instruction." },
    ],
    quiz: [
      { q: "What is an index like the S&P 500?", a: ["One giant company", "A basket that tracks many companies", "A type of bank account", "A government rule"], c: 1, why: "It tracks many companies to show how the market is doing overall." },
      { q: "A bear market is when prices…", a: ["Rise 20% or more", "Stay flat for a year", "Fall about 20% or more from a high", "Only move on Fridays"], c: 2, why: "Bears swipe down — a fall of roughly 20% or more." },
      { q: "Volatility means…", a: ["How much and how fast a price swings", "How big the company is", "How much profit it makes", "The number of shares"], c: 0, why: "High volatility = a wilder ride." },
    ],
  },
  {
    id: "news",
    group: "Reading the market",
    title: "News, hype & the crowd",
    summary: "Tell real news from noise",
    icon: Newspaper,
    tint: "#e6dcf5",
    steps: [
      { t: "News moves prices", p: ["Earnings reports, new products, lawsuits, a CEO leaving — news changes what people expect, so prices move.", "The magic question: does this change how much money the company will make in the future?"], key: "Not all news matters. Ask about future profit." },
      { t: "Headline sorter", p: ["For each headline, decide: good for the business, bad, or doesn't matter much?"], w: Headlines },
      { t: "Spotting hype", p: ["🚩 Red-flag words: “guaranteed”, “can't lose”, “to the moon”, “buy before it's too late!”", "🚩 Tips from strangers online, or influencers who might be paid to promote a stock.", "Some people pump up a stock with hype, then sell to the latecomers. That's called a pump and dump."] },
      { t: "Already priced in", p: ["By the time news shows up in your feed, professional traders have usually already acted on it.", "Chasing a stock that just jumped 50% in a day often means buying from people taking their profits."], key: "If it's in every headline, it's probably already in the price." },
    ],
    quiz: [
      { q: "The best question to ask about a headline is…", a: ["Is it exciting?", "Will it change how much money the company makes?", "How many likes did it get?", "Is the CEO famous?"], c: 1, why: "Future profit is what drives long-term value." },
      { q: "Someone online says “This stock is GUARANTEED to 10x — buy NOW!” This is…", a: ["Great advice", "A red flag for hype", "An official report", "A dividend"], c: 1, why: "No investment is guaranteed. Pressure + promises = hype." },
      { q: "Why is chasing a stock that jumped 60% today risky?", a: ["Stocks can't go higher than that", "It's illegal", "The news may already be priced in and it can fall back", "Exchanges close early"], c: 2, why: "Late buyers often end up buying at the top." },
    ],
  },
  {
    id: "diversify",
    group: "Smart decisions",
    title: "Don't put all your eggs in one basket",
    summary: "Spread out your risk",
    icon: Layers,
    tint: "#d9dfed",
    steps: [
      { t: "What is risk?", p: ["Risk is the chance that things don't go the way you hoped — and you lose money.", "Every company can have a bad year. Some even go out of business. You can't predict which one will be unlucky."] },
      { t: "Surprise year simulator", p: ["Pick your companies, then play a year. A surprise event will hit some businesses hard."], w: Diversify },
      { t: "Funds: many companies in one", p: ["An index fund or ETF holds lots of companies in one investment. Buying one share spreads your money across all of them.", "Diversification protects you from one company's bad luck. But if the whole market falls, a diversified portfolio can still drop."], key: "Spreading out = smaller bumps, not zero bumps." },
    ],
    quiz: [
      { q: "Why spread your money over several companies?", a: ["One company's bad year hurts you less", "It guarantees profit", "It removes all risk", "Fees are lower"], c: 0, why: "Losses in one can be balanced by others." },
      { q: "An index fund…", a: ["Owns just one company", "Holds many companies in one investment", "Never changes in value", "Is a savings account"], c: 1, why: "One purchase, many companies." },
      { q: "Can a diversified portfolio still lose money?", a: ["No, never", "Yes, if the whole market drops", "Only on weekends", "Only if it has 2 stocks"], c: 1, why: "Diversifying lowers single-company risk, not market risk." },
    ],
  },
  {
    id: "time",
    group: "Smart decisions",
    title: "Time is your superpower",
    summary: "The magic of compounding",
    icon: Sprout,
    tint: "#dceedd",
    steps: [
      { t: "Money that makes money", p: ["Compounding means your earnings start earning too. $100 grows to $107, then the next year you earn growth on $107, and so on.", "It's like a snowball rolling downhill — small at first, then it gets big fast."] },
      { t: "Grow your snowball", p: ["Change the sliders. Watch how the orange (growth) takes over when you give it more years."], w: Compound },
      { t: "Start early, stay long", p: ["⏱️ Rule of 72: divide 72 by the yearly growth rate to guess how long money takes to double. At 8% → about 9 years.", "Over long periods, the US stock market has grown around 10% a year on average before inflation — but single years have ranged from big losses to big gains.", "You're young, so you have the most valuable ingredient: time."], key: "The best time to start is early. The second best is now." },
    ],
    quiz: [
      { q: "Compounding means…", a: ["Earning returns on your earlier returns", "Paying extra fees", "Buying lots of stocks at once", "Selling every year"], c: 0, why: "Growth on top of growth — the snowball." },
      { q: "Using the Rule of 72, money growing 8% a year doubles in about…", a: ["3 years", "9 years", "20 years", "72 years"], c: 1, why: "72 ÷ 8 = 9." },
      { q: "Ava starts investing at 15, Ben at 30, same amount each month. Who likely has more at 60?", a: ["Ben", "Ava", "Exactly the same", "Nobody can have more"], c: 1, why: "Ava's money has 15 extra years to compound." },
    ],
  },
  {
    id: "when",
    group: "Smart decisions",
    title: "When to invest",
    summary: "Get ready, then invest steadily",
    icon: CalendarClock,
    tint: "#fff1b8",
    steps: [
      { t: "Get ready first", p: ["Before investing, smart investors check: ① savings for emergencies, ② no expensive debt, ③ money they won't need for 5+ years, ④ a plan they understand."], key: "Invest only money you can leave alone for years." },
      { t: "Am I ready?", p: ["Be honest! Tick each box that's true for you."], w: ReadyCheck },
      { t: "Can you time the market?", p: ["Lots of people try to buy at the exact bottom. Let's see how that goes…"], w: TimingGame },
      { t: "Dollar-cost averaging", p: ["Instead of guessing, invest the same amount on a regular schedule — like $20 every month.", "When prices are low, your $20 buys more shares. When prices are high, it buys fewer. You don't need to predict anything."], key: "Time in the market beats timing the market." },
      { t: "Good moments to buy", p: ["✅ On your regular schedule, as part of your plan.", "✅ After researching a company you understand.", "✅ When a good business goes 'on sale' because the whole market dipped — not because the business broke."] },
    ],
    quiz: [
      { q: "What should come BEFORE investing in stocks?", a: ["A new phone", "Emergency savings", "Borrowing money", "A hot tip"], c: 1, why: "A safety cushion means you won't be forced to sell at a bad time." },
      { q: "Dollar-cost averaging means…", a: ["Investing the same amount on a regular schedule", "Buying only $1 stocks", "Selling when prices fall", "Averaging your test scores"], c: 0, why: "Steady amounts, steady schedule — no guessing." },
      { q: "The market dropped 15%, but your companies are still strong and your goal is 10 years away. Sensible move?", a: ["Sell everything now", "Stop investing forever", "Stick to your plan and keep investing", "Borrow money to buy more"], c: 2, why: "Your plan hasn't changed — and prices are lower." },
    ],
  },
  {
    id: "whennot",
    group: "Smart decisions",
    title: "When NOT to invest",
    summary: "Red lights, and keeping your cool",
    icon: Ban,
    tint: "#ffd6d0",
    steps: [
      { t: "Red lights 🔴", p: ["Don't invest when…", "• You'll need the money soon (in less than about 3 years).", "• It's borrowed money.", "• You can't explain what you're buying.", "• You feel FOMO — fear of missing out — from hype.", "• You're trying to win back losses fast.", "• Someone is pressuring you to decide right now."] },
      { t: "Green, yellow or red?", p: ["Read each situation and decide what a smart investor would do."], w: Scenarios },
      { t: "The market roller coaster", p: ["Feelings are the biggest danger. Fear makes people sell at the bottom; greed makes them buy at the top.", "You own $1,000 of stock and have $300 cash. Ride through a crash — what will you do each month?"], w: Coaster },
      { t: "When to sell", p: ["✅ Good reasons: the business got worse for good, you need the money for your goal, or you found a better investment after research.", "❌ Bad reasons: the price dipped, a scary headline, everyone else is selling."], key: "Sell because of the business, not because of your feelings." },
      { t: "Write your investing rules", p: ["Make your own plan now, while you're calm. When the market gets wild, read it again."], w: Plan },
    ],
    quiz: [
      { q: "You're saving for a bike you'll buy next month. Should that money go into stocks?", a: ["Yes, to grow it fast", "No — you need it soon", "Yes, in one hot stock", "Only if it's Monday"], c: 1, why: "Short-term money belongs in savings, not stocks." },
      { q: "The market crashes 25% in a month. Panic-selling usually…", a: ["Locks in your losses", "Guarantees a profit", "Makes prices go up", "Is required by law"], c: 0, why: "Selling at the bottom turns a temporary drop into a real loss." },
      { q: "Which is a GOOD reason to sell a stock?", a: ["It went down yesterday", "A friend is selling", "The business itself has gotten much worse", "A scary headline"], c: 2, why: "Decisions should follow the business, not the noise." },
    ],
  },
];

if (LESSONS.some((l, i) => l.id !== LESSON_IDS[i]))
  console.error("LESSONS and LESSON_IDS are out of sync");

/* ---------- lesson player ---------- */
function Player({ index, ctx, mine, onDone, onClose, onOpen, startStep = 0, onStep }) {
  const L = LESSONS[index],
    total = L.steps.length + L.quiz.length + 1,
    // A reload can resume a lesson, but quiz answers aren't kept, so resume
    // no further than the first question.
    [step, setStep] = useState(() =>
      clamp(Math.floor(Number(startStep)) || 0, 0, L.steps.length),
    ),
    [answers, setAnswers] = useState({}),
    // A tap only chooses; "Check answer" commits, so a slip costs nothing.
    [choice, setChoice] = useState({}),
    [tried, setTried] = useState(-1);
  useEffect(() => {
    onStep?.(step);
  }, [step]);
  const inQuiz = step >= L.steps.length && step < total - 1,
    qi = step - L.steps.length,
    finished = step === total - 1,
    score = L.quiz.filter((q, i) => answers[i] === q.c).length;
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);
  useEffect(() => {
    if (finished) onDone(L.id, score, L.quiz.length);
  }, [finished]);
  const s = L.steps[step],
    q = L.quiz[qi],
    Icon = L.icon,
    W = s?.w;
  const checking = inQuiz && answers[qi] == null,
    canNext = !checking || choice[qi] != null,
    tryIt = mine && TRY[L.id]?.(mine),
    // Activities are the point of a lesson: nudge, but never trap.
    untried = Boolean(W) && !s.passive && tried !== step,
    engage = () => tried !== step && setTried(step);
  return (
    <section className="lh-player card">
      <div className="lh-top">
        <button className="outline" onClick={onClose}>
          <ArrowLeft size={15} /> Learning hub
        </button>
        <div className="lh-dots" aria-label={`Step ${step + 1} of ${total}`}>
          {Array.from({ length: total }, (_, i) => (
            <i key={i} className={i < step ? "done" : i === step ? "now" : ""} />
          ))}
        </div>
      </div>
      <div className="lh-heading">
        <span className="lh-badge" style={{ background: L.tint }}>
          <Icon size={22} />
        </span>
        <div>
          <small>
            LESSON {index + 1} OF {LESSONS.length} · {L.group.toUpperCase()}
          </small>
          <h2>{L.title}</h2>
        </div>
      </div>
      <div className="lh-body" key={step}>
        {s && (
          <>
            <h3>{s.t}</h3>
            {s.p.map((t, i) => (
              <p key={i}>{t}</p>
            ))}
            {W && (
              <div
                className="lh-widget"
                onClickCapture={engage}
                onInputCapture={engage}
                onKeyDownCapture={engage}
              >
                <W {...ctx} />
              </div>
            )}
            {s.key && (
              <div className="lh-key">
                <Lightbulb size={18} />
                <span>
                  <b>Key idea:</b> {s.key}
                </span>
              </div>
            )}
          </>
        )}
        {inQuiz && (
          <>
            <small className="lh-qnum">
              QUICK CHECK · QUESTION {qi + 1} OF {L.quiz.length}
            </small>
            <h3>{q.q}</h3>
            <div className="lh-answers">
              {q.a.map((a, i) => {
                const picked = answers[qi];
                return (
                  <button
                    key={i}
                    disabled={picked != null}
                    aria-pressed={picked == null ? choice[qi] === i : undefined}
                    className={
                      picked != null
                        ? i === q.c
                          ? "right"
                          : picked === i
                            ? "wrong"
                            : ""
                        : choice[qi] === i
                          ? "chosen"
                          : ""
                    }
                    onClick={() => setChoice({ ...choice, [qi]: i })}
                  >
                    <span>{String.fromCharCode(65 + i)}</span>
                    {a}
                  </button>
                );
              })}
            </div>
            {answers[qi] != null && (
              <div className={"lh-feedback " + (answers[qi] === q.c ? "good" : "bad")}>
                {answers[qi] === q.c ? <CircleCheck /> : <CircleX />}
                <span>
                  <b>{answers[qi] === q.c ? "Correct! " : "Not quite. "}</b>
                  {q.why}
                </span>
              </div>
            )}
          </>
        )}
        {finished && (
          <div className="lh-result big">
            <Trophy />
            <h3>Lesson complete!</h3>
            <div className="lh-stars" aria-label={`${score} of ${L.quiz.length} correct`}>
              {L.quiz.map((_, i) => (
                <Star key={i} size={30} fill={i < score ? "#ffb02e" : "none"} />
              ))}
            </div>
            <p>
              You got {score} of {L.quiz.length} questions right.
              {score < L.quiz.length && " Review the lesson anytime to earn all the stars."}
            </p>
            <div className="lh-chips center">
              {index < LESSONS.length - 1 ? (
                <button className="primary" onClick={() => onOpen(index + 1)}>
                  Next: {LESSONS[index + 1].title} <ArrowRight size={15} />
                </button>
              ) : (
                <button className="primary" onClick={onClose}>
                  <Trophy size={15} /> See all your badges
                </button>
              )}
              <button className="outline" onClick={() => { setStep(0); setAnswers({}); setChoice({}); }}>
                <RotateCcw size={15} /> Retake
              </button>
            </div>
            {tryIt && (
              <div className="lh-try">
                <b>Try it for real</b>
                <p>{tryIt.text}</p>
                <a className="outline" href={tryIt.hash}>
                  {tryIt.label} <ArrowRight size={15} />
                </a>
              </div>
            )}
          </div>
        )}
      </div>
      {!finished && (
        <div className="lh-nav">
          <button className="outline" disabled={step === 0} onClick={() => setStep(step - 1)}>
            <ArrowLeft size={15} /> Back
          </button>
          <button
            className={untried ? "outline" : "primary"}
            disabled={!canNext}
            onClick={() =>
              checking
                ? setAnswers({ ...answers, [qi]: choice[qi] })
                : setStep(step + 1)
            }
          >
            {checking
              ? "Check answer"
              : untried
              ? "Skip activity"
              : step === L.steps.length - 1
                ? "Start quiz"
                : step === total - 2
                  ? "Finish"
                  : "Next"}
            <ArrowRight size={15} />
          </button>
        </div>
      )}
    </section>
  );
}

// After each lesson, one thing to go and do in the real app.
const TRY = {
  stock: () => ({
    text: "Find a company you already know and see what one share of it costs today.",
    label: "Explore companies",
    hash: "#/explore",
  }),
  prices: (m) => ({
    text:
      "Open " + m.first.name + " and look at how far its price has moved since the market last closed. Buyers and sellers did that.",
    label: "Open " + m.first.name,
    hash: "#/explore?stock=" + m.first.symbol,
  }),
  charts: (m) => ({
    text:
      "Open " + m.first.name + "’s real chart and tap 1W, 1M and ALL. Is it an uptrend, a downtrend or sideways?",
    label: "Open " + m.first.name + "’s chart",
    hash: "#/explore?stock=" + m.first.symbol,
  }),
  numbers: () => ({
    text: "Tap “All companies” and sort by market cap. What is the biggest company you recognise?",
    label: "Compare companies",
    hash: "#/explore",
  }),
  mood: () => ({
    text: "Look at your own portfolio chart. Any wobble you see is the market’s mood at work.",
    label: "See my portfolio",
    hash: "#/overview",
  }),
  news: (m) => ({
    text:
      "Read a real headline about " + m.first.name + " and ask: does this change what the company sells or spends?",
    label: "Read " + m.first.name + " news",
    hash: "#/explore?stock=" + m.first.symbol,
  }),
  diversify: (m) =>
    m.count
      ? {
          text:
            "You own " + m.count + (m.count === 1 ? " company in " : " companies in ") +
            m.sectors + (m.sectors === 1 ? " sector. " : " sectors. ") +
            (m.sectors < 3
              ? "Could a different kind of business balance your basket?"
              : "That’s a nicely mixed basket."),
          label: "Check my holdings",
          hash: "#/overview",
        }
      : {
          text: "You don’t own any companies yet. When you choose some, try picking different kinds of businesses.",
          label: "Explore companies",
          hash: "#/explore",
        },
  time: () => ({
    text: "Your portfolio chart is just getting started. Check it once a week and watch what time does.",
    label: "See my portfolio",
    hash: "#/overview",
  }),
  when: (m) =>
    m.trades
      ? {
          text: "Look back at your trades. Can you say the reason behind each one?",
          label: "Review my trades",
          hash: "#/activity",
        }
      : {
          text: "Ready for a first practice trade? Choose a company you understand.",
          label: "Explore companies",
          hash: "#/explore",
        },
  whennot: () => ({
    text: "Before your next trade, stop at the “Before you trade” question on the company’s page.",
    label: "Explore companies",
    hash: "#/explore",
  }),
};

/* ---------- hub ---------- */
export function Learn({
  userId,
  lesson,
  setLesson,
  progress,
  plan,
  api,
  onLearning,
  startStep,
  onStep,
  mine,
}) {
  const [saveError, setSaveError] = useState("");
  useEffect(() => {
    const legacy = takeLegacy(userId);
    if (!legacy) return;
    legacy.results = legacy.results.filter((r) => LESSON_IDS.includes(r.lesson));
    api("lessons/import", legacy)
      .then((r) => {
        clearLegacy(userId);
        onLearning(r);
      })
      .catch(() => {});
  }, [userId]);
  const done = LESSONS.filter((l) => progress[l.id]).length,
    stars = LESSONS.reduce((s, l) => s + (progress[l.id]?.score || 0), 0),
    next = LESSONS.findIndex((l) => !progress[l.id]);
  const finish = (id, score) => {
    setSaveError("");
    api("lesson", { lesson: id, score })
      .then(onLearning)
      .catch(() =>
        setSaveError("Your score couldn't be saved. Check your connection and retake the quiz."),
      );
  };
  const ctx = {
    plan,
    savePlan: (p) => api("plan", p).then(onLearning),
  };
  if (lesson != null)
    return (
      <>
        {saveError && (
          <p role="alert" className="error">
            {saveError}
          </p>
        )}
        <Player
        key={lesson}
        index={lesson}
        ctx={ctx}
        mine={mine}
        onDone={finish}
        onClose={() => setLesson(null)}
        onOpen={setLesson}
        startStep={startStep}
        onStep={onStep}
        />
      </>
    );
  const groups = [...new Set(LESSONS.map((l) => l.group))];
  return (
    <div className="lh-hub">
      <section className="card lh-progress">
        <div>
          <small>YOUR PROGRESS</small>
          <h2>
            {done === LESSONS.length
              ? "All lessons complete! 🎉"
              : done
                ? `${done} of ${LESSONS.length} lessons complete`
                : "Start your investing journey"}
          </h2>
          <div className="lh-meter">
            <i style={{ width: (done / LESSONS.length) * 100 + "%" }} />
          </div>
          <p>
            <Star size={14} fill="#ffb02e" /> {stars} of {LESSONS.length * 3} stars earned
          </p>
        </div>
        {next >= 0 && (
          <button className="primary" onClick={() => setLesson(next)}>
            {done ? "Continue" : "Start"}: {LESSONS[next].title} <ArrowRight size={15} />
          </button>
        )}
      </section>
      {groups.map((g) => (
        <div key={g}>
          <h3 className="lh-group">{g}</h3>
          <div className="lh-grid">
            {LESSONS.map((l, i) =>
              l.group !== g ? null : (
                <button className="card lh-tile" key={l.id} onClick={() => setLesson(i)}>
                  <span className="lh-badge" style={{ background: l.tint }}>
                    <l.icon size={24} />
                  </span>
                  <div>
                    <small>LESSON {i + 1}</small>
                    <h2>{l.title}</h2>
                    <p>{l.summary}</p>
                    <b>
                      {progress[l.id] ? (
                        <>
                          <span className="lh-tilestars">
                            {[0, 1, 2].map((k) => (
                              <Star key={k} size={14} fill={k < progress[l.id].score ? "#ffb02e" : "none"} />
                            ))}
                          </span>
                          Review ›
                        </>
                      ) : (
                        <>
                          <BookOpen size={14} /> {l.steps.length + 3} steps · Start ›
                        </>
                      )}
                    </b>
                  </div>
                  {progress[l.id] && (
                    <span className="lh-done" aria-label="Completed">
                      <Check size={14} />
                    </span>
                  )}
                </button>
              ),
            )}
          </div>
        </div>
      ))}
      <p className="lh-disclaimer">
        Lessons use made-up companies and simplified numbers to teach ideas. Real
        investing involves risk — talk with a parent or guardian before
        investing real money.
      </p>
    </div>
  );
}
