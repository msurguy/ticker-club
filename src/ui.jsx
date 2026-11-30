import React, { useEffect, useRef, useState } from "react";
import { X, CircleHelp, Eye, EyeOff, Minus, Plus } from "lucide-react";

export function Modal({ title, close, children, className = "" }) {
  const ref = useRef();
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={className}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onMouseDown={(e) => {
        // Only a press on the dimmed backdrop closes, never one on the padding.
        if (e.target !== ref.current) return;
        const r = ref.current.getBoundingClientRect();
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        )
          close();
      }}
    >
      <div className="dialogHead">
        <h2>{title}</h2>
        <button className="icon" onClick={close} aria-label="Close">
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

/* ---------- glossary ---------- */
// Plain-language definitions, each pointing at the lesson that teaches it.
const TERMS = {
  paper: [
    "Paper trading",
    "Practising with pretend money. The prices are real, the money isn't, so mistakes are free.",
    "stock",
  ],
  buyingPower: [
    "Buying power",
    "The virtual cash you have left to buy shares with.",
  ],
  value: [
    "Portfolio value",
    "Everything you have added together: your cash plus what all your shares are worth right now.",
  ],
  marketValue: [
    "Market value",
    "What these shares are worth right now: number of shares × today's price.",
  ],
  return: [
    "Return",
    "How much you've gained or lost compared with what you paid, shown as a percent.",
    "time",
  ],
  marketCap: [
    "Market cap",
    "What the whole company is worth: its share price × the number of shares that exist.",
    "numbers",
  ],
  sector: [
    "Sector",
    "A group of companies that do similar things, like technology or energy.",
    "diversify",
  ],
  change: [
    "Daily change",
    "How much the price moved compared with the last time the market closed.",
    "prices",
  ],
  fee: [
    "Trading fee",
    "A small charge on every trade. Real brokers can charge fees too, so trading very often costs money.",
  ],
  realized: [
    "Locked-in gain",
    "Money you actually made or lost by selling. Until you sell, a gain is only on paper and can still change.",
    "when",
  ],
  share: [
    "Share",
    "One small slice of a company. Own a share and you own a tiny piece of the business.",
    "stock",
  ],
};
export function Term({ k, children }) {
  const [at, setAt] = useState(null),
    ref = useRef();
  const [name, text, lesson] = TERMS[k];
  useEffect(() => {
    if (!at) return;
    const close = (e) => {
      if (e.type === "keydown" && e.key !== "Escape") return;
      if (e.type === "pointerdown" && ref.current?.contains(e.target)) return;
      setAt(null);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [at]);
  return (
    <span className="term" ref={ref}>
      {children}
      <button
        type="button"
        className="termbutton"
        aria-label={"What does " + name.toLowerCase() + " mean?"}
        aria-expanded={Boolean(at)}
        onClick={(e) => {
          e.stopPropagation();
          if (at) return setAt(null);
          const r = e.currentTarget.getBoundingClientRect(),
            width = Math.min(270, innerWidth - 16);
          setAt({
            width,
            left: Math.max(8, Math.min(r.left - 20, innerWidth - width - 8)),
            ...(r.bottom + 170 > innerHeight
              ? { bottom: innerHeight - r.top + 6 }
              : { top: r.bottom + 6 }),
          });
        }}
      >
        <CircleHelp size={13} />
      </button>
      {at && (
        <span className="termtip" role="tooltip" style={at}>
          <b>{name}</b>
          {text}
          {lesson && (
            <a
              href={"#/learn/" + lesson}
              onClick={() => setAt(null)}
            >
              Learn more in a lesson ›
            </a>
          )}
        </span>
      )}
    </span>
  );
}

/* ---------- form pieces ---------- */
export function SecretInput({ label, hint, ...props }) {
  const [shown, setShown] = useState(false);
  return (
    <label>
      {label}
      <span className="secret">
        <input {...props} type={shown ? "text" : "password"} />
        <button
          type="button"
          aria-label={shown ? "Hide" : "Show"}
          aria-pressed={shown}
          onClick={() => setShown(!shown)}
        >
          {shown ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </span>
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function Stepper({ value, onChange, max, label }) {
  const n = Number(value) || 0;
  return (
    <div className="stepper">
      <button
        type="button"
        aria-label="One fewer share"
        disabled={n <= 1}
        onClick={() => onChange(String(Math.max(1, n - 1)))}
      >
        <Minus size={17} />
      </button>
      <input
        aria-label={label}
        type="number"
        inputMode="numeric"
        min="1"
        max="1000000"
        step="1"
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={(e) => e.target.select()}
      />
      <button
        type="button"
        aria-label="One more share"
        disabled={max != null && n >= max}
        onClick={() => onChange(String(n + 1))}
      >
        <Plus size={17} />
      </button>
    </div>
  );
}
