import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  Bookmark,
  Search,
  ArrowDown,
  ArrowUp,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
} from "lucide-react";
import { Brand, money, percent, tone } from "./visuals";
import { Term } from "./ui";
const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 2,
});
const orderFields = [
  ["marketCap", "Market cap"],
  ["name", "Company name"],
  ["symbol", "Ticker"],
  ["sector", "Sector"],
  ["industry", "Industry"],
  ["country", "Country"],
  ["price", "Share price"],
  ["change", "Daily change"],
  ["volume", "Volume"],
];
// Brands kids already meet in daily life: an easier way in than 6,000 rows.
const SHELVES = [
  ["play", "🎮 Games & shows", "RBLX TTWO NFLX DIS SPOT SONY MAT HAS"],
  ["food", "🍔 Food & drinks", "MCD KO PEP SBUX HSY CMG DPZ GIS KHC YUM WEN"],
  ["wear", "👟 Shoes & clothes", "NKE LULU DECK CROX UAA GAP AEO"],
  ["tech", "💻 Phones & tech", "AAPL MSFT GOOGL NVDA AMZN META SNAP PINS"],
  ["shop", "🛒 Stores", "WMT TGT COST HD LOW BBY DKS"],
  ["go", "🚗 Cars & travel", "TSLA F GM RACE UBER ABNB DAL LUV"],
].map(([id, label, symbols]) => [id, label, new Set(symbols.split(" "))]);
const KNOWN = new Set(SHELVES.flatMap(([, , set]) => [...set]));
const shelfSet = (id) =>
  id === "known" ? KNOWN : (SHELVES.find(([s]) => s === id)?.[2] ?? null);
const defaults = {
  shelf: "known",
  query: "",
  sector: "",
  industry: "",
  country: "",
  size: "",
  movement: "",
  low: "",
  high: "",
  field: "marketCap",
  direction: "desc",
  group: false,
};
const textFields = ["name", "symbol", "sector", "country", "industry"];
const firstDirection = (field) => (textFields.includes(field) ? "asc" : "desc");
const columns = [
  ["name", "Company"],
  ["sector", "Sector", "sector", "wideonly"],
  ["marketCap", "Market cap", "marketCap", "wideonly"],
  ["price", "Price"],
  ["change", "Daily change", "change", "wideonly"],
];
// Filters survive a trip to another tab and back.
let remembered = { f: defaults, page: 0 };
let catalogRequest;
function loadCatalog(api) {
  return (catalogRequest ??= api("catalog").catch((e) => {
    catalogRequest = null;
    throw e;
  }));
}
function choices(rows, key) {
  return [...new Set(rows.map((s) => s[key]).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b),
  );
}
function Select({ label, value, onChange, options, all }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {all && <option value="">{all}</option>}
        {options.map((o) => {
          const [k, v] = Array.isArray(o) ? o : [o, o];
          return (
            <option value={k} key={k}>
              {v}
            </option>
          );
        })}
      </select>
    </label>
  );
}
export function Explore({
  api,
  watchlist,
  onWatch,
  onStock,
  watchOnly,
  setWatchOnly,
  live,
}) {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [attempt, retry] = useState(0),
    [f, F] = useState(remembered.f),
    [page, P] = useState(remembered.page),
    [more, M] = useState(
      () =>
        !!(
          remembered.f.industry ||
          remembered.f.country ||
          remembered.f.size ||
          remembered.f.movement ||
          remembered.f.low ||
          remembered.f.high
        ),
    );
  const top = useRef();
  useEffect(() => {
    remembered = { f, page };
  }, [f, page]);
  const sortBy = (field) => {
    P(0);
    F((old) => ({
      ...old,
      field,
      direction:
        old.field === field
          ? old.direction === "asc"
            ? "desc"
            : "asc"
          : firstDirection(field),
    }));
  };
  const turn = (to) => {
    P(to);
    // Start the new page at its first row instead of its last.
    setTimeout(() => top.current?.scrollIntoView({ block: "start" }));
  };
  useEffect(() => {
    let active = true;
    loadCatalog(api)
      .then((d) => active && setData(d))
      .catch((e) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [api, attempt]);
  const set = (key, value) => {
    P(0);
    F((old) => ({
      ...old,
      [key]: value,
      ...(key === "sector" ? { industry: "" } : {}),
    }));
  };
  // Prices in the directory come from a daily download. Where we already hold
  // a newer quote (holdings, watchlist, starter stocks), show that instead so
  // the same company doesn't carry two prices.
  const rows = useMemo(
    () =>
      data?.stocks.map((s) => {
        const q = live?.get(s.symbol);
        return q ? { ...s, price: q.price, change: q.change } : s;
      }),
    [data, live],
  );
  const options = useMemo(
    () => ({
      sectors: choices(rows || [], "sector"),
      countries: choices(rows || [], "country"),
      industries: choices(
        (rows || []).filter((s) => !f.sector || s.sector === f.sector),
        "industry",
      ),
    }),
    [rows, f.sector],
  );
  const filtered = useMemo(() => {
    const q = f.query.toLowerCase().trim(),
      saved = new Set(watchlist),
      // Searching or opening the watchlist always looks at every company.
      shelf = q || watchOnly ? null : shelfSet(f.shelf);
    const sizes = {
      Mega: [200e9, Infinity],
      Large: [10e9, 200e9],
      Mid: [2e9, 10e9],
      Small: [300e6, 2e9],
      Micro: [0, 300e6],
    };
    return (rows || [])
      .filter(
        (s) =>
          (!watchOnly || saved.has(s.symbol)) &&
          (!shelf || shelf.has(s.symbol)) &&
          (!q || (s.name + " " + s.symbol).toLowerCase().includes(q)) &&
          (!f.sector || s.sector === f.sector) &&
          (!f.industry || s.industry === f.industry) &&
          (!f.country || s.country === f.country) &&
          (!f.size ||
            (s.marketCap != null &&
              s.marketCap >= sizes[f.size][0] &&
              s.marketCap < sizes[f.size][1])) &&
          (!f.movement ||
            (f.movement === "up" ? s.change > 0 : s.change < 0)) &&
          (!f.low || s.price >= Number(f.low)) &&
          (!f.high || s.price <= Number(f.high)),
      )
      .sort((a, b) => {
        if (f.group && a.sector !== b.sector)
          return a.sector.localeCompare(b.sector);
        const x = a[f.field],
          y = b[f.field];
        if (x == null || y == null)
          return (
            Number(x == null) - Number(y == null) ||
            a.symbol.localeCompare(b.symbol)
          );
        const result = typeof x === "string" ? x.localeCompare(y) : x - y;
        return (
          result * (f.direction === "asc" ? 1 : -1) ||
          a.symbol.localeCompare(b.symbol)
        );
      });
  }, [rows, f, watchOnly, watchlist]);
  if (!data)
    return (
      <section className="card padded">
        <p role="status">{error || "Loading the stock directory…"}</p>
        {error && (
          <button
            onClick={() => {
              setError("");
              retry(attempt + 1);
            }}
          >
            Retry
          </button>
        )}
      </section>
    );
  const pages = Math.max(1, Math.ceil(filtered.length / 30)),
    current = Math.min(page, pages - 1),
    start = current * 30,
    visible = filtered.slice(start, start + 30),
    asc = f.direction === "asc",
    text = textFields.includes(f.field),
    snapshot = new Date(data.retrieved).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    }),
    reset = () => {
      F(defaults);
      P(0);
      setWatchOnly(false);
    },
    everything = () => {
      F({ ...defaults, shelf: "" });
      P(0);
      setWatchOnly(false);
    },
    shelved = !f.query.trim() && !watchOnly && f.shelf;
  return (
    <section className="card screener">
      <div className="screentop">
        <div className="filters">
          <label className="search">
            <Search size={18} />
            <input
              aria-label="Search stocks"
              placeholder={"Search all " + rows.length.toLocaleString() + " companies"}
              value={f.query}
              onChange={(e) => set("query", e.target.value)}
            />
          </label>
          <button
            className={"outline " + (watchOnly ? "on" : "")}
            aria-pressed={watchOnly}
            onClick={() => {
              P(0);
              setWatchOnly(!watchOnly);
            }}
          >
            <Bookmark size={15} />
            Watchlist
          </button>
        </div>
        <div className="shelves" role="group" aria-label="Kinds of companies">
          {[
            ["known", "⭐ Companies you know"],
            ...SHELVES,
            ["", "All " + rows.length.toLocaleString() + " companies"],
          ].map(([id, label]) => (
            <button
              key={id}
              className={shelved === id || (!shelved && !id) ? "on" : ""}
              aria-pressed={f.shelf === id}
              onClick={() => {
                if (watchOnly) setWatchOnly(false);
                F((old) => ({ ...old, shelf: id, query: "" }));
                P(0);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="screenfields">
          <Select
            label="Category"
            all="All sectors"
            value={f.sector}
            onChange={(v) => set("sector", v)}
            options={options.sectors}
          />
          <Select
            label="Sort by"
            value={f.field}
            onChange={(v) => {
              P(0);
              F({ ...f, field: v, direction: firstDirection(v) });
            }}
            options={orderFields}
          />
          <button
            className="outline"
            aria-label={"Sort order: " + (asc ? "ascending" : "descending")}
            onClick={() => set("direction", asc ? "desc" : "asc")}
          >
            {asc ? (
              <ArrowUpNarrowWide size={16} />
            ) : (
              <ArrowDownWideNarrow size={16} />
            )}
            {text
              ? asc
                ? "A to Z"
                : "Z to A"
              : asc
                ? "Low to high"
                : "High to low"}
          </button>
          <button
            className="outline"
            aria-expanded={more}
            onClick={() => M(!more)}
          >
            {more ? "Hide filters" : "More filters"}
          </button>
        </div>
        {more && (
          <div className="screenfields advanced">
            <Select
              label="Industry"
              all="All industries"
              options={options.industries}
              value={f.industry}
              onChange={(v) => set("industry", v)}
            />
            <Select
              label="Country"
              all="All countries"
              options={options.countries}
              value={f.country}
              onChange={(v) => set("country", v)}
            />
            <Select
              label="Company size"
              all="Any size"
              options={["Mega", "Large", "Mid", "Small", "Micro"]}
              value={f.size}
              onChange={(v) => set("size", v)}
            />
            <Select
              label="Daily move"
              all="Any move"
              options={[
                ["up", "Gainers"],
                ["down", "Decliners"],
              ]}
              value={f.movement}
              onChange={(v) => set("movement", v)}
            />
            {[
              ["low", "Minimum price ($)"],
              ["high", "Maximum price ($)"],
            ].map(([k, v]) => (
              <label key={k}>
                {v}
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={f[k]}
                  onChange={(e) => set(k, e.target.value)}
                />
              </label>
            ))}
          </div>
        )}
        <div className="screenmeta">
          <strong>
            {filtered.length.toLocaleString()}{" "}
            {filtered.length === 1 ? "company" : "companies"}
          </strong>
          <label>
            <input
              type="checkbox"
              checked={f.group}
              onChange={(e) => set("group", e.target.checked)}
            />{" "}
            Group by sector
          </label>
          <button className="reset" onClick={reset}>
            Reset filters
          </button>
        </div>
        <small>
          List prices are from {snapshot}; companies you own or watch show
          their latest price. Open any company to see today’s price before
          you trade.
        </small>
      </div>
      <div className="tablewrap" ref={top}>
        <table>
          <thead>
            <tr>
              {columns.map(([field, label, term, cls]) => (
                <th
                  key={field}
                  className={cls}
                  aria-sort={
                    f.field !== field
                      ? undefined
                      : asc
                        ? "ascending"
                        : "descending"
                  }
                >
                  <button className="sorthead" onClick={() => sortBy(field)}>
                    {label}
                    {f.field === field &&
                      (asc ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                  </button>
                  {term && <Term k={term} />}
                </th>
              ))}
              <th>Watch</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((s, i) => (
              <React.Fragment key={s.symbol}>
                {f.group && (!i || s.sector !== visible[i - 1].sector) && (
                  <tr>
                    <th colSpan="6" className="grouphead">
                      {s.sector}
                    </th>
                  </tr>
                )}
                <tr>
                  <td>
                    <button
                      className="company"
                      onClick={() => onStock(s.symbol, s)}
                    >
                      <Brand s={s.symbol} />
                      <span>
                        <strong>{s.name}</strong>
                        <small>
                          {s.symbol}
                          <span className="narrowonly">
                            {s.sector ? " · " + s.sector : ""}
                          </span>
                        </small>
                      </span>
                    </button>
                  </td>
                  <td className="wideonly">{s.sector}</td>
                  <td className="wideonly">
                    {s.marketCap == null
                      ? "—"
                      : "$" + compact.format(s.marketCap)}
                  </td>
                  <td>
                    {money(s.price)}
                    <small className={"narrowonly " + tone(s.change)}>
                      {percent(s.change)}
                    </small>
                  </td>
                  <td className={"wideonly " + tone(s.change)}>
                    {percent(s.change)}
                  </td>
                  <td>
                    <button
                      className="icon"
                      aria-label={
                        (watchlist.includes(s.symbol)
                          ? "Stop watching "
                          : "Watch ") + s.name
                      }
                      aria-pressed={watchlist.includes(s.symbol)}
                      onClick={() => onWatch(s.symbol)}
                    >
                      <Bookmark
                        size={15}
                        fill={
                          watchlist.includes(s.symbol) ? "currentColor" : "none"
                        }
                      />
                    </button>
                  </td>
                </tr>
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {!visible.length && (
        <div className="empty noresults">
          <p>
            {watchOnly && !watchlist.length
              ? "Your watchlist is empty. Tap the bookmark next to a company to follow it."
              : f.query
                ? "No company matches “" +
                  f.query.trim() +
                  "”. Try part of its name or its ticker, like “Disney” or “DIS”."
                : "No stocks match these filters."}
          </p>
          <button className="outline" onClick={everything}>
            Show all companies
          </button>
        </div>
      )}
      {pages > 1 && (
        <div className="pagination">
          <button disabled={!current} onClick={() => turn(current - 1)}>
            Previous
          </button>
          <span>
            Page {current + 1} of {pages.toLocaleString()}
          </span>
          <button
            disabled={current + 1 >= pages}
            onClick={() => turn(current + 1)}
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}
