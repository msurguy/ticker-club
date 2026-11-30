import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Plus,
  Star,
  BookOpen,
  Wallet,
  KeyRound,
  Pencil,
  Trash2,
  ChevronRight,
  BriefcaseBusiness,
  History,
  Bookmark,
  Target,
} from "lucide-react";
import { Modal, SecretInput } from "./ui";
import { Holdings, TradeLog } from "./Portfolio";
import { LESSONS, PLAN_RULE_TEXT } from "./Learn";
import { money, percent, tone } from "./visuals";

const signInName = (c) => c.username || c.email;
const usesPin = (c) => Boolean(c.username);
const ago = (t) => {
  if (!t) return "No trades yet";
  const days = Math.floor((Date.now() - t) / 86400000);
  return (
    "Last trade " +
    (days < 1 ? "today" : days === 1 ? "yesterday" : days + " days ago")
  );
};

function Stat({ label, value, note, noteTone }) {
  return (
    <div className="stat">
      <small>{label}</small>
      <b>{value}</b>
      {note && <span className={noteTone || ""}>{note}</span>}
    </div>
  );
}

export function Family({ d, api, refresh, childId, go, notify }) {
  const [form, setForm] = useState(null), // "add" | "cash" | "pin" | "name" | "remove"
    [loaded, setLoaded] = useState(null),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false);
  const summary = d.children.find((c) => String(c.id) === String(childId)),
    child = loaded?.id === childId ? loaded.data : null;
  useEffect(() => {
    if (!childId) return;
    let active = true;
    api("child/" + childId)
      .then((c) => active && setLoaded({ id: childId, data: c }))
      .catch((e) => active && setErr(e.message));
    return () => {
      active = false;
    };
  }, [childId, d]);
  const open = (f) => {
    setErr("");
    setForm(f);
  };
  const submit = (path, done) => async (e) => {
    e.preventDefault();
    if (busy) return;
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setErr("");
    try {
      await api(path, body);
      await refresh();
      setForm(null);
      done(body);
    } catch (x) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };
  const error = err && (
    <p role="alert" className="error">
      {err}
    </p>
  );

  const dialogs = (
    <>
      {form === "add" && (
        <Modal title="Add a child" close={() => setForm(null)}>
          {error}
          <form
            onSubmit={submit("children", (b) =>
              notify(b.name + " can now sign in as " + b.username.toLowerCase()),
            )}
          >
            <label>
              Child’s name
              <input name="name" required maxLength="60" autoComplete="off" />
            </label>
            <label>
              Username
              <input
                name="username"
                required
                minLength="3"
                maxLength="20"
                pattern="[A-Za-z0-9_.\-]+"
                autoCapitalize="none"
                autoComplete="off"
                spellCheck="false"
              />
              <small>
                What they type to sign in. Letters and numbers, no spaces. No
                email needed.
              </small>
            </label>
            <SecretInput
              label="PIN or password"
              name="password"
              required
              minLength="4"
              maxLength="256"
              autoComplete="new-password"
              hint="At least 4 characters. Pick something they can remember."
            />
            <label>
              Starting virtual cash ($)
              <input
                type="number"
                min="1"
                max="10000000"
                step=".01"
                name="cash"
                defaultValue="1000"
                required
              />
              <small>
                Pretend money to invest. A smaller amount makes each choice
                matter more.
              </small>
            </label>
            <button disabled={busy} className="primary wide">
              Create child account
            </button>
          </form>
        </Modal>
      )}
      {summary && form === "cash" && (
        <Modal
          title={"Add cash for " + summary.name}
          close={() => setForm(null)}
        >
          {error}
          <form
            onSubmit={submit("child/" + summary.id, (b) =>
              notify(money(Number(b.addCash)) + " added for " + summary.name),
            )}
          >
            <p>
              Works like an allowance. Added cash counts as money put in, so it
              won’t show up as an investing gain.
            </p>
            <label>
              Amount of virtual cash ($)
              <input
                type="number"
                min="1"
                max="10000000"
                step=".01"
                name="addCash"
                defaultValue="100"
                required
                autoFocus
              />
            </label>
            <button disabled={busy} className="primary wide">
              Add cash
            </button>
          </form>
        </Modal>
      )}
      {summary && form === "pin" && (
        <Modal
          title={"New " + (usesPin(summary) ? "PIN" : "password")}
          close={() => setForm(null)}
        >
          {error}
          <form
            onSubmit={submit("child/" + summary.id, () =>
              notify("Saved. " + summary.name + " will need to sign in again."),
            )}
          >
            <p>
              {summary.name} signs in as <b>{signInName(summary)}</b>. Saving
              signs them out on every device.
            </p>
            <SecretInput
              label={usesPin(summary) ? "New PIN or password" : "New password"}
              name="password"
              required
              minLength={usesPin(summary) ? 4 : 8}
              maxLength="256"
              autoComplete="new-password"
              autoFocus
            />
            <button disabled={busy} className="primary wide">
              Save
            </button>
          </form>
        </Modal>
      )}
      {summary && form === "name" && (
        <Modal title="Change name" close={() => setForm(null)}>
          {error}
          <form
            onSubmit={submit("child/" + summary.id, () =>
              notify("Name updated"),
            )}
          >
            <label>
              Child’s name
              <input
                name="name"
                required
                maxLength="60"
                defaultValue={summary.name}
                autoFocus
              />
            </label>
            <button disabled={busy} className="primary wide">
              Save
            </button>
          </form>
        </Modal>
      )}
      {summary && form === "remove" && (
        <Modal
          title={"Remove " + summary.name + "?"}
          close={() => setForm(null)}
        >
          {error}
          <p>
            This permanently deletes {summary.name}’s portfolio, trade history,
            watchlist and lesson progress. It can’t be undone.
          </p>
          <button
            disabled={busy}
            className="primary wide danger"
            onClick={async () => {
              setBusy(true);
              setErr("");
              try {
                await api("child/" + summary.id, { remove: true });
                go({ tab: "family" });
                await refresh();
                setForm(null);
                notify(summary.name + "’s account was removed");
              } catch (x) {
                setErr(x.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <Trash2 size={16} />
            Delete {summary.name}’s account
          </button>
          <button className="textbutton" onClick={() => setForm(null)}>
            Keep the account
          </button>
        </Modal>
      )}
    </>
  );

  /* ----- one child ----- */
  if (childId) {
    if (!summary)
      return (
        <section className="card padded">
          <p className="empty">That child account isn’t in your family.</p>
          <button className="outline" onClick={() => go({ tab: "family" })}>
            <ArrowLeft size={15} /> Family
          </button>
        </section>
      );
    const gain = summary.value == null ? null : summary.value - summary.initial,
      first = summary.name.split(" ")[0];
    return (
      <div className="family">
        <div className="childhead">
          <button className="outline" onClick={() => go({ tab: "family" })}>
            <ArrowLeft size={15} /> Family
          </button>
          <div className="childactions">
            <button className="outline" onClick={() => open("cash")}>
              <Wallet size={15} /> Add cash
            </button>
            <button className="outline" onClick={() => open("pin")}>
              <KeyRound size={15} /> New {usesPin(summary) ? "PIN" : "password"}
            </button>
            <button className="outline" onClick={() => open("name")}>
              <Pencil size={15} /> Rename
            </button>
            <button className="outline" onClick={() => open("remove")}>
              <Trash2 size={15} /> Remove
            </button>
          </div>
        </div>
        <div className="childname">
          <span className="avatar">{summary.name.slice(0, 1).toUpperCase()}</span>
          <div>
            <h1>{summary.name}</h1>
            <p>Signs in as {signInName(summary)}</p>
          </div>
        </div>
        <section className="card childstats">
          <Stat
            label="Portfolio value"
            value={money(summary.value)}
            note={
              gain == null
                ? null
                : (gain >= 0 ? "+" : "") +
                  money(gain) +
                  " (" +
                  percent((gain / summary.initial) * 100) +
                  ")"
            }
            noteTone={tone(gain)}
          />
          <Stat
            label="Cash"
            value={money(summary.cash)}
            note={money(summary.initial) + " put in"}
          />
          <Stat
            label="Lessons"
            value={summary.lessons + " of " + LESSONS.length}
            note={summary.stars + " of " + LESSONS.length * 3 + " quiz stars"}
          />
          <Stat
            label="Trades"
            value={summary.trades}
            note={ago(summary.lastTrade)}
          />
        </section>
        {error}
        {!child ? (
          !err && <p role="status">Loading {first}’s account…</p>
        ) : (
          <div className="childgrid">
            <div className="column">
            <section className="card">
              <div className="cardtop padded">
                <h2>
                  <BriefcaseBusiness size={20} />
                  Holdings
                </h2>
                <span className="tag">{child.positions.length} stocks</span>
              </div>
              <Holdings
                data={child}
                empty={first + " hasn’t bought any shares yet."}
              />
            </section>
            <section className="card padded">
              <h2>
                <History size={20} />
                Trades
              </h2>
              <TradeLog
                data={child}
                empty={first + " hasn’t made any trades yet."}
              />
            </section>
            </div>
            <div className="column">
            <section className="card padded">
              <h2>
                <BookOpen size={20} />
                Lessons
              </h2>
              <ul className="childlessons">
                {LESSONS.map((l, i) => {
                  const r = child.lessons[l.id];
                  return (
                    <li key={l.id} className={r ? "" : "todo"}>
                      <span>
                        {i + 1}. {l.title}
                      </span>
                      <b
                        aria-label={
                          r ? r.score + " of " + r.total + " stars" : undefined
                        }
                      >
                        {r
                          ? "★".repeat(r.score) +
                            "☆".repeat(r.total - r.score) +
                            (r.attempts > 1
                              ? " · " + r.attempts + " tries"
                              : "")
                          : "Not started"}
                      </b>
                    </li>
                  );
                })}
              </ul>
            </section>
              <section className="card padded">
                <h2>
                  <Bookmark size={20} />
                  Watchlist
                </h2>
                {child.watch.length ? (
                  <p className="chips">
                    {child.watch.map((s) => (
                      <span className="tag" key={s}>
                        {s}
                      </span>
                    ))}
                  </p>
                ) : (
                  <p className="empty">
                    {first} isn’t following any companies yet.
                  </p>
                )}
              </section>
              <section className="card padded">
                <h2>
                  <Target size={20} />
                  Investing plan
                </h2>
                {child.plan ? (
                  <>
                    <p>
                      <b>{child.plan.goal || "No goal written yet"}</b> ·{" "}
                      {money(child.plan.amount)} a month · needs it in{" "}
                      {child.plan.years}
                    </p>
                    <ul className="childrules">
                      {child.plan.rules.map((r) => (
                        <li key={r}>{PLAN_RULE_TEXT[r]}</li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="empty">
                    {first} writes a plan in the last lesson. It will show up
                    here.
                  </p>
                )}
              </section>
            </div>
          </div>
        )}
        {dialogs}
      </div>
    );
  }

  /* ----- everyone ----- */
  return (
    <div className="family">
      {!d.children.length && (
        <section className="card padded familyintro">
          <h2>Set up your first investor</h2>
          <p>
            Each child gets their own sign-in, virtual cash and lessons. You can
            see their portfolio, trades and quiz results here.
          </p>
          <button className="primary" onClick={() => open("add")}>
            <Plus size={16} />
            Add a child
          </button>
        </section>
      )}
      <div className="childcards">
        {d.children.map((c) => {
          const gain = c.value == null ? null : c.value - c.initial;
          return (
            <button
              className="card childcard"
              key={c.id}
              onClick={() => go({ tab: "family", arg: String(c.id) })}
            >
              <span className="childcardtop">
                <span className="avatar">{c.name.slice(0, 1).toUpperCase()}</span>
                <span className="grow">
                  <strong>{c.name}</strong>
                  <small>Signs in as {signInName(c)}</small>
                </span>
                <ChevronRight size={18} />
              </span>
              <span className="childvalue">
                <b>{money(c.value)}</b>
                {gain != null && tone(gain) && (
                  <span className={"daychange " + tone(gain)}>
                    {(gain >= 0 ? "+" : "") + money(gain)}
                  </span>
                )}
              </span>
              <span className="childmeta">
                <span>
                  <Wallet size={14} /> {money(c.cash)} cash
                </span>
                <span>
                  <BriefcaseBusiness size={14} /> {c.holdings}{" "}
                  {c.holdings === 1 ? "stock" : "stocks"}
                </span>
                <span>
                  <BookOpen size={14} /> {c.lessons} of {LESSONS.length} lessons
                </span>
                <span>
                  <Star size={14} /> {c.stars} stars
                </span>
              </span>
              <small>{ago(c.lastTrade)}</small>
            </button>
          );
        })}
        {d.children.length > 0 && (
          <button className="card childcard addchild" onClick={() => open("add")}>
            <Plus size={22} />
            Add a child
          </button>
        )}
      </div>
      {dialogs}
    </div>
  );
}
