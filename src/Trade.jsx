import React, { useEffect, useRef, useState } from "react";
import { Bookmark } from "lucide-react";
import { Modal, Term, Stepper } from "./ui";
import { Chart, RangePicker, Brand, money, percent, tone } from "./visuals";
import { Research } from "./Research";

const plural = (n) => n + (n === 1 ? " share" : " shares");

export function StockDialog({
  symbol,
  seed,
  d,
  api,
  refresh,
  close,
  onWatch,
  notify,
}) {
  const [stock, setStock] = useState(
      () =>
        d.stocks.find((s) => s.symbol === symbol) ??
        (seed ? { ...seed, price: null, change: null } : null),
    ),
    [history, setHistory] = useState([]),
    [range, setRange] = useState("1M"),
    [side, setSide] = useState("buy"),
    [qty, setQty] = useState("1"),
    [step, setStep] = useState("ticket"),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false),
    [logo, setLogo] = useState(null);
  const request = useRef("");
  useEffect(() => {
    let active = true;
    const update = async () => {
      try {
        const next = await api("stock/" + symbol);
        if (!active) return;
        setStock(next);
        const series = await api("history/" + symbol);
        if (active) setHistory(series);
      } catch (e) {
        if (active) setErr(e.message);
      }
    };
    update();
    const timer = setInterval(update, 60000);
    return () => {
      clearInterval(timer);
      active = false;
    };
  }, [symbol]);

  if (!stock)
    return (
      <Modal title={symbol} close={close}>
        {err ? (
          <p role="alert" className="error">
            {err}
          </p>
        ) : (
          <p role="status">Loading {symbol}…</p>
        )}
      </Modal>
    );

  const sample = d.quoteSource === "sample",
    buy = side === "buy",
    position = d.positions.find((p) => p.symbol === symbol),
    held = position?.qty || 0,
    cents = stock.price == null ? null : Math.round(stock.price * 100),
    cash = Math.round(d.cash * 100),
    // The $1 fee comes out of cash too, so leave room for it.
    max = buy ? (cents ? Math.max(0, Math.floor((cash - 100) / cents)) : 0) : held,
    n = Number(qty),
    whole = Number.isInteger(n) && n >= 1,
    valid = cents != null && whole && n <= max,
    total = cents == null || !whole ? null : cents * n + (buy ? 100 : -100),
    after = total == null ? null : cash + (buy ? -total : total),
    watching = d.watch.includes(symbol),
    // What these shares cost when bought, and so what selling them locks in.
    paid = !buy && position && whole ? Math.round(position.basis * 100) * n : null,
    locked = paid == null || cents == null ? null : cents * n - paid,
    lockedText =
      locked == null
        ? null
        : (locked >= 0 ? "+" : "−") +
          money(Math.abs(locked) / 100) +
          (paid ? " (" + percent((locked / paid) * 100) + ")" : "");
  const problem =
    cents == null
      ? "Waiting for a price before you can trade."
      : !whole
        ? "Enter a whole number of shares."
        : n <= max
          ? ""
          : buy
            ? max
              ? "You have enough cash for up to " + plural(max) + "."
              : "One share costs more than your cash."
            : held
              ? "You own " + plural(held) + "."
              : "You don't own any " + symbol + " shares to sell.";
  const quoteLine = sample
    ? "Sample price for practice"
    : stock.at
      ? (stock.provider || "Finnhub") +
        " price from " +
        new Date(stock.at).toLocaleString(undefined, {
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        })
      : "Waiting for a price…";
  const pick = (next) => {
    setSide(next);
    setErr("");
    if (next === "sell" && held && n > held) setQty(String(held));
  };
  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      await api("order", {
        symbol,
        side,
        qty: n,
        price: cents,
        request: request.current,
      });
      await refresh();
      close();
      notify((buy ? "Bought " : "Sold ") + plural(n) + " of " + stock.name, {
        label: "See my portfolio",
        hash: "#/overview",
      });
    } catch (e) {
      let message = e.message;
      if (/price changed/i.test(message))
        try {
          const next = await api("stock/" + symbol);
          setStock(next);
          message =
            "The price just moved to " +
            money(next.price) +
            ". Check the new total, then confirm.";
        } catch {}
      setErr(message);
    } finally {
      setBusy(false);
    }
  };

  if (step === "review")
    return (
      <Modal title="Review your order" close={close}>
        {err && (
          <p role="alert" className="error">
            {err}
          </p>
        )}
        <p>
          {buy ? "Buy" : "Sell"}{" "}
          <b>
            {plural(n)} of {stock.name}
          </b>{" "}
          with virtual money.
        </p>
        {[
          ["Price per share", money(stock.price)],
          [plural(n), money((cents * n) / 100)],
          [<Term k="fee">Trading fee</Term>, (buy ? "+" : "−") + "$1.00"],
          [buy ? "Total cost" : "You receive", money(total / 100), "total"],
          ["Cash after this trade", money(after / 100)],
          ...(locked == null
            ? []
            : [
                ["You paid for these shares", money(paid / 100)],
                [
                  <Term k="realized">
                    {locked < 0 ? "Loss you lock in" : "Gain you lock in"}
                  </Term>,
                  lockedText,
                  tone(locked),
                ],
              ]),
        ].map(([k, v, c], i) => (
          <div className={"summary " + (c === "total" ? c : "")} key={i}>
            <span>{k}</span>
            <b className={c && c !== "total" ? c : ""}>{v}</b>
          </div>
        ))}
        <small className="quoteline">
          {quoteLine}. Practice trades can fill at any hour.
        </small>
        {!valid && !err && (
          <p role="alert" className="error">
            {problem}
          </p>
        )}
        <button
          disabled={busy || !valid}
          className="primary wide"
          onClick={confirm}
        >
          {busy ? "Placing order…" : "Confirm practice trade"}
        </button>
        <button
          className="textbutton"
          onClick={() => {
            setErr("");
            setStep("ticket");
          }}
        >
          Change order
        </button>
      </Modal>
    );

  return (
    <Modal title={stock.name} close={close} className="stockdialog">
      <div className="stocklayout">
        <div className="stockmain">
          {err && (
            <p role="alert" className="error">
              {err}
            </p>
          )}
          <div className="stockrow">
            <Brand s={symbol} logo={logo} />
            <div className="grow">
              <strong>{symbol}</strong>
              <small>{stock.sector}</small>
            </div>
            <button
              className={"outline " + (watching ? "on" : "")}
              aria-pressed={watching}
              onClick={() => onWatch(symbol)}
            >
              <Bookmark size={15} fill={watching ? "currentColor" : "none"} />
              {watching ? "Watching" : "Watch"}
            </button>
          </div>
          <div className="pricehead">
            <div className="balance smallbalance">{money(stock.price)}</div>
            {stock.change != null && stock.price != null && (
              <span className={"daychange " + tone(stock.change)}>
                {percent(stock.change)} since last close
              </span>
            )}
          </div>
          <small>{quoteLine}</small>
          <RangePicker value={range} onChange={setRange} />
          <Chart
            series={history}
            range={range}
            empty="This chart fills in as new prices arrive. Check back soon."
          />
          <Research key={symbol} stock={stock} api={api} onLogo={setLogo} />
        </div>
        <form
          className="ticket"
          aria-label="Trade"
          onSubmit={(e) => {
            e.preventDefault();
            if (!valid) return;
            request.current =
              globalThis.crypto?.randomUUID?.() ||
              Date.now() + "-" + Math.random();
            setErr("");
            setStep("review");
          }}
        >
          <div className="tickettop">
            <div className="switch" role="group" aria-label="Buy or sell">
              {["buy", "sell"].map((v) => (
                <button
                  type="button"
                  className={side === v ? "on" : ""}
                  aria-pressed={side === v}
                  key={v}
                  onClick={() => pick(v)}
                >
                  {v === "buy" ? "Buy" : "Sell"}
                </button>
              ))}
            </div>
            <span className="owned">
              {held ? "You own " + plural(held) : "You don't own any yet"}
            </span>
          </div>
          <div className="qtyrow">
            <span>
              <Term k="share">Shares</Term>
            </span>
            <Stepper
              label="Number of shares"
              value={qty}
              onChange={setQty}
              max={max}
            />
            <button
              type="button"
              className="maxbutton"
              disabled={!max}
              onClick={() => setQty(String(max))}
            >
              Max {max.toLocaleString()}
            </button>
          </div>
          <dl className="ticketmath">
            <div>
              <dt>
                {whole ? plural(n) : "Shares"} × {money(stock.price)}
              </dt>
              <dd>{cents && whole ? money((cents * n) / 100) : "—"}</dd>
            </div>
            <div>
              <dt>
                <Term k="fee">Trading fee</Term>
              </dt>
              <dd>{buy ? "+" : "−"}$1.00</dd>
            </div>
            <div className="total">
              <dt>{buy ? "Total cost" : "You receive"}</dt>
              <dd>{total == null ? "—" : money(total / 100)}</dd>
            </div>
            <div>
              <dt>
                {buy ? (
                  <Term k="buyingPower">Cash left after</Term>
                ) : (
                  "Cash after"
                )}
              </dt>
              <dd className={valid ? "" : "muted"}>
                {valid ? money(after / 100) : money(d.cash) + " now"}
              </dd>
            </div>
            {locked != null && valid && (
              <div className="lockedrow">
                <dt>
                  <Term k="realized">
                    {locked < 0 ? "Loss you lock in" : "Gain you lock in"}
                  </Term>
                </dt>
                <dd className={tone(locked)}>{lockedText}</dd>
              </div>
            )}
          </dl>
          {problem && (
            <p className="ticketnote" role="status">
              {problem}
            </p>
          )}
          <button disabled={!valid} className="primary wide">
            Review {side} order
          </button>
        </form>
      </div>
    </Modal>
  );
}
