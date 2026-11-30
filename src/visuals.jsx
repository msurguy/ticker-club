import React, { useId, useState } from "react";
export const money = (v) =>
  v == null
    ? "—"
    : v.toLocaleString("en-US", { style: "currency", currency: "USD" });
export const percent = (v) =>
  v == null ? "—" : (v >= 0 ? "+" : "") + v.toFixed(2) + "%";
// Companies without a drawn logo get a tile whose colour is always the same
// for the same ticker, so rows are easy to tell apart at a glance.
const TILES = [
  "rgb(253 226 207)",
  "rgb(220 238 221)",
  "rgb(217 223 237)",
  "rgb(255 242 189)",
  "rgb(255 217 214)",
  "rgb(227 220 245)",
  "rgb(213 238 240)",
  "rgb(243 227 200)",
];
const DRAWN = ["AAPL", "MSFT", "NVDA", "TSLA", "DIS"];
export function Brand({ s, logo }) {
  const [broken, setBroken] = useState(false);
  if (logo && !broken && !DRAWN.includes(s))
    return (
      <span className="logo logo-img" aria-hidden="true">
        <img
          src={logo}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
        />
      </span>
    );
  const tile =
    TILES[[...s].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) % TILES.length];
  return (
    <span
      className={"logo logo-" + s}
      aria-hidden="true"
      style={DRAWN.includes(s) ? undefined : { background: tile }}
    >
      {s === "AAPL" ? (
        <svg viewBox="0 0 24 24">
          <path
            fill="currentColor"
            d="M16.5 1c.1 2.4-1.8 4.5-4.1 4.6-.2-2.2 1.6-4.2 4.1-4.6ZM20.5 17.2c-.5 1.3-2 4.7-4 4.8-1.2.1-1.9-.8-3.5-.8s-2.5.9-3.6.8c-2.5-.1-5.8-5.6-5.8-10 0-3.6 2.2-6 5.2-6 1.5 0 2.5.9 3.7.9s2.4-1 4.1-1c1.6 0 3.1.8 4 2.1-3.7 2.1-3.4 6.9-.1 8.3z"
          />
        </svg>
      ) : s === "MSFT" ? (
        <i className="ms">
          <b />
          <b />
          <b />
          <b />
        </i>
      ) : s === "NVDA" ? (
        <svg viewBox="0 0 32 24">
          <path
            fill="#78ad00"
            d="M14 4V1h17v21H14v-4c-5-.4-10-4.2-13-8 3-3.3 7-5.6 13-6Zm0 3c-3.3.1-6 1.5-8.5 3.4 2.3 2.6 5.2 4.2 8.5 4.5v-2.6c-2.5-.3-4.1-1.7-4.7-2.4 1.6-1.2 3.1-1.7 4.7-1.7V7Zm0 8c4.7.3 8.6-2.3 11.5-5.4-3.1-3-7-5.3-11.5-5.4v2.9c3.3 0 5.9 1.1 8.2 3-2.1 2.1-5 3.4-8.2 2.4V15Z"
          />
        </svg>
      ) : s === "TSLA" ? (
        <svg viewBox="0 0 30 28">
          <path
            fill="#df3039"
            d="M2 4q13-5.7 26 0l-1 2Q15 1.6 3 6zM4 7q11-4 22 0l-3.8 4.3-4.1-1.7L15 26l-3.1-16.4-4 1.7z"
          />
        </svg>
      ) : s === "DIS" ? (
        <span className="dis">D</span>
      ) : (
        s[0]
      )}
    </span>
  );
}
export function Spark({ s, down = false }) {
  const points = Array.from({ length: 27 }, (_, i) =>
    [
      i * 2.6,
      down
        ? 6 + i * 0.45 + 3 * Math.sin(i * 1.3 + s.length) + 2 * Math.sin(i * 2)
        : 20 -
          i * 0.55 +
          3 * Math.sin(i * 1.2 + s.charCodeAt(0)) +
          2 * Math.cos(i * 2.1),
    ].join(","),
  ).join(" ");
  return (
    <svg className="spark" viewBox="0 0 69 28" aria-hidden="true">
      <polyline
        points={points}
        fill="none"
        stroke={down ? "#cc5b46" : "#37876a"}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}
const DAY = 86400000;
export const RANGES = ["1D", "1W", "1M", "3M", "ALL"];
const RANGE_DAYS = { "1D": 1, "1W": 7, "1M": 30, "3M": 90, ALL: 1e6 };
export function Chart({ series, range, empty }) {
  const id = useId(),
    [hover, H] = useState(null);
  const end = series.at(-1)?.at || Date.now();
  let data = series.filter((s) => s.at >= end - RANGE_DAYS[range] * DAY);
  if (!data.length)
    return (
      <div className="empty chartempty">
        {empty || "Your chart will grow as new prices arrive."}
      </div>
    );
  // One reading so far: draw it as a level line rather than an empty box.
  const single = data.length === 1;
  if (single) data = [{ ...data[0], at: data[0].at - 3600000 }, data[0]];
  const values = data.map((s) => s.value),
    min = Math.min(...values),
    max = Math.max(...values),
    // Never zoom in closer than about 1% of the value, so a $1 fee on a
    // $15,000 portfolio reads as flat instead of a cliff.
    pad = Math.max((max - min) * 0.15, Math.abs((max + min) / 2) * 0.01, 0.01),
    lo = Math.max(0, min - pad),
    hi = max + pad,
    w = 630,
    h = 143,
    start = data[0].at,
    span = end - start || 1,
    // Markets close overnight and at weekends. Squeeze those quiet stretches
    // so they don't stretch into long, misleading straight lines.
    quiet = (range === "1D" ? 2 : range === "1W" ? 5 : 24) * 3600000,
    place = [0];
  for (let i = 1; i < data.length; i++)
    place.push(place[i - 1] + Math.min(data[i].at - data[i - 1].at, quiet));
  const width = place.at(-1) || 1,
    nearest = (target) => {
      let best = 0;
      for (let i = 1; i < place.length; i++)
        if (Math.abs(place[i] - target) < Math.abs(place[best] - target))
          best = i;
      return best;
    };
  const pts = data.map((p, i) => [
    (place[i] / width) * w,
    ((hi - p.value) / (hi - lo)) * h,
  ]);
  const path = pts
    .map(([x, y], i) => (i ? "L" : "M") + x.toFixed(2) + "," + y.toFixed(2))
    .join(" ");
  const last = pts.at(-1),
    // The drawing has a small margin, so convert x to a share of its width.
    px = (x) => ((x + 3) / (w + 12)) * 100;
  // Nearest reading to the pointer, measured in time like the line itself.
  const idx = hover == null ? null : nearest(hover * width);
  const short = span < 1.5 * DAY,
    time = (t) =>
      new Date(t).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      }),
    date = (t) =>
      new Date(t).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
    ticks = [0, 0.25, 0.5, 0.75, 1].map((f) =>
      (short ? time : date)(data[nearest(f * width)].at),
    ),
    digits = hi - lo < 20 ? 2 : 0,
    axis = (v) =>
      v.toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      });
  return (
    <div className="chart">
      <div
        className="plot"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const x = ((e.clientX - r.left) / r.width) * (w + 12) - 3;
          H(Math.max(0, Math.min(1, x / w)));
        }}
        onPointerLeave={() => H(null)}
      >
        <svg
          viewBox={"-3 -3 " + (w + 12) + " " + (h + 6)}
          preserveAspectRatio="none"
          role="img"
          aria-label={
            "Value over " +
            range +
            ": from " +
            money(data[0].value) +
            " to " +
            money(data.at(-1).value)
          }
        >
          <defs>
            <pattern id={id} width="7" height="7" patternUnits="userSpaceOnUse">
              <path
                d="M-2 2l4-4M0 7l7-7M5 9l4-4"
                stroke="#eba57a"
                opacity=".5"
                strokeWidth=".8"
              />
            </pattern>
          </defs>
          {[0, 0.33, 0.66, 1].map((f) => (
            <line
              key={f}
              x1="0"
              x2={w}
              y1={f * h}
              y2={f * h}
              className="gridline"
              strokeDasharray="3 5"
            />
          ))}
          <path
            d={path + " L" + last[0] + "," + h + " L0," + h + "Z"}
            fill={"url(#" + id + ")"}
          />
          <path
            d={path}
            fill="none"
            stroke="#e16c3d"
            strokeWidth="2.7"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          {idx != null && (
            <line
              x1={pts[idx][0]}
              x2={pts[idx][0]}
              y1="0"
              y2={h}
              stroke="currentColor"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        <i
          className="chartdot"
          style={{
            left: px((idx == null ? last : pts[idx])[0]) + "%",
            top: (((idx == null ? last : pts[idx])[1] + 3) / (h + 6)) * 100 + "%",
          }}
        />
        {idx != null && (
          <span
            className="charttip"
            style={
              pts[idx][0] > w / 2
                ? { right: 100 - px(pts[idx][0]) + 2 + "%" }
                : { left: px(pts[idx][0]) + 2 + "%" }
            }
          >
            <b>{money(data[idx].value)}</b>
            {single
              ? "Now"
              : date(data[idx].at) + (span < 8 * DAY ? " · " + time(data[idx].at) : "")}
          </span>
        )}
      </div>
      <div className="ylabels">
        {[1, 0.67, 0.34, 0].map((f) => (
          <span key={f}>{axis(lo + f * (hi - lo))}</span>
        ))}
      </div>
      <div className="xlabels">
        {single ? (
          <>
            <span />
            <span>Now</span>
          </>
        ) : (
          ticks.map((t, i) => (
            // A repeated label says nothing new, so leave its slot blank.
            <span key={i}>{t === ticks[i - 1] ? "" : t}</span>
          ))
        )}
      </div>
    </div>
  );
}
export function RangePicker({ value, onChange }) {
  return (
    <div className="range" role="group" aria-label="Chart time range">
      {RANGES.map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          className={value === v ? "selected" : ""}
          onClick={() => onChange(v)}
        >
          {v}
        </button>
      ))}
    </div>
  );
}
// First and last reading inside a range, for "how did I do this week?"
export function rangeChange(series, range) {
  const end = series.at(-1)?.at;
  if (!end || range === "ALL") return null;
  const inside = series.filter((s) => s.at >= end - RANGE_DAYS[range] * DAY);
  // Needs readings at least a few hours apart to mean anything.
  if (inside.length < 2 || end - inside[0].at < 3 * 3600000) return null;
  const from = inside[0].value,
    to = inside.at(-1).value;
  return { amount: to - from, percent: from ? (to / from - 1) * 100 : null };
}
// A change of exactly zero is neither good nor bad.
export const tone = (v) =>
  v == null || Math.abs(v) < 0.005 ? "" : v < 0 ? "negative" : "positive";
