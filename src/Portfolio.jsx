import React from "react";
import { Term } from "./ui";
import { Brand, money, percent, tone } from "./visuals";

const when = (t) =>
  new Date(t).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

export function Holdings({ data, onOpen, hidden, empty }) {
  const vis = (v) => (hidden ? "••••" : money(v));
  if (!data.positions.length)
    return (
      <p className="empty">
        {empty || "Your shares will appear here after your first purchase."}
      </p>
    );
  return (
    <div className="tablewrap">
      <table className="holdings">
        <thead>
          <tr>
            <th>Company</th>
            <th className="wideonly">Shares</th>
            <th className="wideonly">Price</th>
            <th>
              <Term k="marketValue">Market value</Term>
            </th>
            <th>
              <Term k="return">Return</Term>
            </th>
          </tr>
        </thead>
        <tbody>
          {data.positions.map((p) => {
            const s = data.stocks.find((x) => x.symbol === p.symbol),
              gain = s.price == null ? null : (s.price / p.basis - 1) * 100,
              label = (
                <>
                  <Brand s={p.symbol} />
                  <span>
                    <strong>{s.name}</strong>
                    <small>
                      {p.symbol}
                      <span className="narrowonly">
                        {" "}
                        · {p.qty} {p.qty === 1 ? "share" : "shares"} at{" "}
                        {money(s.price)}
                      </span>
                    </small>
                  </span>
                </>
              );
            return (
              <tr key={p.symbol}>
                <td>
                  {onOpen ? (
                    <button
                      className="company"
                      onClick={() => onOpen(p.symbol)}
                    >
                      {label}
                    </button>
                  ) : (
                    <span className="company">{label}</span>
                  )}
                </td>
                <td className="wideonly">{p.qty}</td>
                <td className="wideonly">{money(s.price)}</td>
                <td>{vis(s.price == null ? null : s.price * p.qty)}</td>
                <td className={tone(gain)}>{percent(gain)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function TradeLog({ data, empty }) {
  if (!data.trades.length)
    return (
      <p className="empty">
        {empty || "Your completed trades will appear here."}
      </p>
    );
  return data.trades.map((t) => (
    <div className="stockrow" key={t.id}>
      <Brand s={t.symbol} />
      <div className="grow">
        <strong>
          {t.side === "buy" ? "Bought" : "Sold"} {t.qty}{" "}
          {data.stocks.find((s) => s.symbol === t.symbol)?.name ?? t.symbol}
        </strong>
        <small>
          {t.symbol} · {when(t.at)} · $1 fee
        </small>
      </div>
      <div className="right">
        <strong>{money(t.qty * t.price + (t.side === "buy" ? 1 : -1))}</strong>
        <small>{money(t.price)} / share</small>
        {t.side === "sell" && (
          <small className={tone(t.realized)}>
            {(t.realized >= 0 ? "+" : "−") + money(Math.abs(t.realized))}{" "}
            {t.realized < 0 ? "loss" : "gain"}
          </small>
        )}
      </div>
    </div>
  ));
}

export function TradeTotals({ data }) {
  const sells = data.trades.filter((t) => t.side === "sell"),
    locked = sells.reduce((sum, t) => sum + t.realized, 0),
    fees = data.trades.reduce((sum, t) => sum + t.fee, 0);
  if (!data.trades.length) return null;
  return (
    <div className="tradetotals">
      <div className="stat">
        <small>Trades</small>
        <b>{data.trades.length}</b>
        <span>
          {data.trades.length - sells.length} buys · {sells.length} sells
        </span>
      </div>
      <div className="stat">
        <small>
          <Term k="realized">Locked-in gains</Term>
        </small>
        <b className={tone(locked)}>
          {sells.length ? (locked >= 0 ? "+" : "−") + money(Math.abs(locked)) : "—"}
        </b>
        <span>{sells.length ? "from shares you sold" : "nothing sold yet"}</span>
      </div>
      <div className="stat">
        <small>
          <Term k="fee">Fees paid</Term>
        </small>
        <b>{money(fees)}</b>
        <span>$1 on every trade</span>
      </div>
    </div>
  );
}
