import React, { useState, useEffect } from "react";
const questions = {
  AAPL: "Would this news change how many people buy an iPhone or pay for Apple services?",
  NVDA: "Does the story suggest that customers will need more or fewer NVIDIA chips?",
  DIS: "Could this change how many people visit Disney parks or pay for streaming?",
  MSFT: "How might this affect what businesses spend on Microsoft software or cloud services?",
  TSLA: "Could this change how many cars Tesla sells, or how much it costs to build one?",
  GOOGL:
    "Could this affect what advertisers pay to reach people on Google or YouTube?",
  AMZN: "Is this story about shoppers, cloud customers, or the cost of serving them?",
  SPOT: "Could this change how many listeners pay for Spotify or what it costs to offer music?",
  KO: "Could this change how many drinks people buy or how much each drink costs to make?",
  NKE: "Could this change demand for Nike shoes or the price shoppers will pay?",
};
// Data providers shout ("NEW YORK STOCK EXCHANGE, INC."); say it plainly.
function exchangeName(v) {
  if (/nasdaq/i.test(v)) return "Nasdaq";
  if (/new york|nyse/i.test(v))
    return /arca/i.test(v) ? "NYSE Arca" : "New York Stock Exchange";
  return v
    .replace(/,?\s+inc\.?$/i, "")
    .toLowerCase()
    .replace(/\b[a-z]/g, (c) => c.toUpperCase());
}
function wentPublic(v) {
  const day = new Date(v + "T12:00:00");
  if (Number.isNaN(day.getTime())) return v;
  const years = Math.floor((Date.now() - day) / (365.25 * 86400000));
  return (
    day.toLocaleDateString("en-US", { month: "long", year: "numeric" }) +
    (years > 0 ? " · " + years + (years === 1 ? " year ago" : " years ago") : "")
  );
}
export function Research({ stock, api, onLogo }) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    let active = true;
    setResult(null);
    api("research/" + stock.symbol)
      .then((r) => {
        if (!active) return;
        setResult(r);
        onLogo?.(r.profile?.data?.logo || null);
      })
      .catch(() => active && setResult({ error: true }));
    return () => {
      active = false;
    };
  }, [stock.symbol, api]);
  const p = result?.profile?.data,
    news = result?.news;
  return (
    <section className="research" aria-label="Company research">
      <h3>Inside {stock.name}</h3>
      <p>{stock.about}</p>
      {p && (
        <dl>
          {[
            ["Industry", p.industry],
            ["Where its shares trade", p.exchange && exchangeName(p.exchange)],
            ["First sold shares to the public", p.ipo && wentPublic(p.ipo)],
          ]
            .filter(([, v]) => v)
            .map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
        </dl>
      )}
      {p && (
        <small>
          Company facts from Finnhub
          {result.profile.stale ? " · saved copy" : ""}
        </small>
      )}
      <h3>Company news</h3>
      {news?.data?.length > 0 ? (
        <>
          <ul>
            {news.data.map((n) => (
              <li key={n.url}>
                <a href={n.url} target="_blank" rel="noopener noreferrer">
                  {n.title}
                </a>
                <small>
                  {n.source} ·{" "}
                  {new Date(n.at).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </small>
              </li>
            ))}
          </ul>
          <small>Stories open on the publisher’s website in a new tab.</small>
          {news.stale && (
            <small>
              Showing news saved {new Date(news.updated).toLocaleString()}.
            </small>
          )}
        </>
      ) : (
        <p role="status">
          {!result
            ? "Loading company research…"
            : result.configured === false
              ? "News stories appear here when live market data is connected."
              : news?.data && !news.stale
                ? "No kid-friendly stories in the past 30 days."
                : "Company news is temporarily unavailable."}
        </p>
      )}
      <div className="think">
        <b>Before you trade</b>
        <p>
          {questions[stock.symbol] ??
            "Could this news change what customers buy or how much the company spends?"}{" "}
          What evidence would help you check?
        </p>
      </div>
    </section>
  );
}
