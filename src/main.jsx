import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Plus,
  Users,
  Trophy,
  Wallet,
  Check,
  Download,
  Trash2,
  RotateCcw,
  Smartphone,
  X,
  CalendarDays,
  ChevronDown,
} from "lucide-react";
import "./style.css";

const GOAL = 101000;
const VALUES = Array.from({ length: 100 }, (_, i) => (i + 1) * 20);
const KEY = "savings-challenge-local-v1";
const money = (n) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n || 0);
const today = () => new Date().toISOString().slice(0, 10);
const makePerson = (name) => ({
  id: crypto.randomUUID(),
  name: name.trim(),
  completed: [],
  history: [],
});
const initial = () => ({ people: [makePerson("Me")], activeId: null });
function loadData() {
  try {
    const value = JSON.parse(localStorage.getItem(KEY));
    if (value?.people?.length)
      return { ...value, activeId: value.activeId || value.people[0].id };
  } catch {}
  const data = initial();
  data.activeId = data.people[0].id;
  return data;
}

function App() {
  const [data, setData] = useState(loadData);
  const [newName, setNewName] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [showPeople, setShowPeople] = useState(false);
  const [notice, setNotice] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const active =
    data.people.find((p) => p.id === data.activeId) || data.people[0];

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(data));
  }, [data]);
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 2400);
    return () => clearTimeout(t);
  }, [notice]);

  const totalSaved = active.completed.reduce((s, v) => s + v, 0);
  const remaining = GOAL - totalSaved;
  const percent = (totalSaved / GOAL) * 100;
  const allStats = useMemo(
    () =>
      data.people
        .map((p) => {
          const saved = p.completed.reduce((s, v) => s + v, 0);
          return {
            ...p,
            saved,
            count: p.completed.length,
            percent: (saved / GOAL) * 100,
          };
        })
        .sort((a, b) => b.saved - a.saved),
    [data.people],
  );
  const allSaved = allStats.reduce((s, p) => s + p.saved, 0);

  function updateActive(fn) {
    setData((prev) => ({
      ...prev,
      people: prev.people.map((p) => (p.id === active.id ? fn(p) : p)),
    }));
  }
  function toggleAmount(value) {
    const done = active.completed.includes(value);
    updateActive((p) => ({
      ...p,
      completed: done
        ? p.completed.filter((v) => v !== value)
        : [...p.completed, value].sort((a, b) => a - b),
      history: [
        ...p.history,
        {
          id: crypto.randomUUID(),
          amount: value,
          action: done ? "Removed" : "Saved",
          date: today(),
          at: Date.now(),
        },
      ],
    }));
    setNotice(
      done ? `${money(value)} removed` : `${money(value)} marked as saved`,
    );
  }
  function addPerson(e) {
    e.preventDefault();
    if (!newName.trim()) return;
    if (
      data.people.some(
        (p) => p.name.toLowerCase() === newName.trim().toLowerCase(),
      )
    ) {
      setNotice("A participant with that name already exists");
      return;
    }
    const person = makePerson(newName);
    setData((p) => ({
      ...p,
      people: [...p.people, person],
      activeId: person.id,
    }));
    setNewName("");
    setShowAdd(false);
    setNotice("Participant added");
  }

  function renamePerson(person) {
    const nextName = window.prompt("Edit participant name", person.name);

    // Cancel clicked
    if (nextName === null) return;

    const cleanName = nextName.trim();

    // Prevent empty names
    if (!cleanName) {
      setNotice("Name cannot be empty");
      return;
    }

    // Prevent duplicate names
    if (
      data.people.some(
        (p) =>
          p.id !== person.id &&
          p.name.toLowerCase() === cleanName.toLowerCase(),
      )
    ) {
      setNotice("A participant with that name already exists");
      return;
    }

    // Update only the name, preserving savings and history
    setData((prev) => ({
      ...prev,
      people: prev.people.map((p) =>
        p.id === person.id ? { ...p, name: cleanName } : p,
      ),
    }));

    setNotice("Participant name updated");
  }

  function removePerson(person) {
    if (data.people.length === 1) {
      setNotice("Keep at least one participant");
      return;
    }
    if (!window.confirm(`Remove ${person.name} and their savings history?`))
      return;
    const people = data.people.filter((p) => p.id !== person.id);
    setData((p) => ({
      ...p,
      people,
      activeId: p.activeId === person.id ? people[0].id : p.activeId,
    }));
    setNotice(`${person.name} removed`);
  }
  function resetPerson() {
    updateActive((p) => ({ ...p, completed: [], history: [] }));
    setConfirmReset(false);
    setNotice(`${active.name}'s challenge reset`);
  }
  function exportCsv() {
    const rows = [
      [
        "Participant",
        "Saved amount (INR)",
        "Remaining (INR)",
        "Completed boxes",
        "Progress (%)",
      ],
    ];
    allStats.forEach((p) =>
      rows.push([
        p.name,
        p.saved,
        GOAL - p.saved,
        p.count,
        p.percent.toFixed(2),
      ]),
    );
    rows.push([]);
    rows.push(["Participant", "Date", "Action", "Amount (INR)"]);
    data.people.forEach((p) =>
      p.history.forEach((h) => rows.push([p.name, h.date, h.action, h.amount])),
    );
    const csv = rows
      .map((row) =>
        row.map((v) => `"${String(v ?? "").replaceAll('"', '""')}"`).join(","),
      )
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "savings-challenge-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  }
  async function install() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">₹</div>
          <div>
            <div className="brand-name">Savings Challenge</div>
            <div className="brand-sub">Small steps. Big savings.</div>
          </div>
        </div>
        <div className="top-actions">
          {installPrompt && (
            <button className="install-btn" onClick={install}>
              <Smartphone size={16} /> Install app
            </button>
          )}
          <button
            className="icon-btn"
            title="Participants"
            onClick={() => setShowPeople(true)}
          >
            <Users size={19} />
            <span>{data.people.length}</span>
          </button>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">THE ₹20–₹2,000 CHALLENGE</span>
            <h1>
              Save your way to
              <br />
              <em>₹1,01,000.</em>
            </h1>
            <p>
              Choose an amount whenever you save it. Tick off all 100 boxes and
              reach your goal.
            </p>
          </div>
          <div className="hero-stamp">
            <span>YOUR GOAL</span>
            <strong>₹1,01,000</strong>
            <small>100 savings boxes</small>
          </div>
        </section>

        <section className="person-row">
          <div className="person-picker-wrap">
            <label htmlFor="person-select">TRACKING SAVINGS FOR</label>
            <div className="select-wrap">
              <select
                id="person-select"
                value={active.id}
                onChange={(e) =>
                  setData((p) => ({ ...p, activeId: e.target.value }))
                }
              >
                {data.people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={17} />
            </div>
          </div>
          <button className="add-btn" onClick={() => setShowAdd(true)}>
            <Plus size={17} /> Add person
          </button>
        </section>

        <section className="stats-grid">
          <article className="stat-card primary-stat">
            <div className="stat-head">
              <span>Saved by {active.name}</span>
              <Wallet size={18} />
            </div>
            <strong>{money(totalSaved)}</strong>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${Math.min(percent, 100)}%` }}
              />
            </div>
            <div className="stat-foot">
              <span>{percent.toFixed(1)}% completed</span>
              <span>{active.completed.length}/100 boxes</span>
            </div>
          </article>
          <article className="stat-card">
            <div className="stat-head">
              <span>Still to save</span>
              <span className="stat-dot orange" />
            </div>
            <strong>{money(remaining)}</strong>
            <small>To reach the ₹1,01,000 goal</small>
          </article>
          <article className="stat-card">
            <div className="stat-head">
              <span>Everyone's savings</span>
              <Users size={18} />
            </div>
            <strong>{money(allSaved)}</strong>
            <small>
              Across {data.people.length}{" "}
              {data.people.length === 1 ? "participant" : "participants"}
            </small>
          </article>
        </section>

        <section className="challenge-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">YOUR SAVINGS BOARD</span>
              <h2>Tap a box to mark it saved</h2>
              <p>Each amount can be checked off once for {active.name}.</p>
            </div>
            <div className="board-actions">
              <button className="light-btn" onClick={exportCsv}>
                <Download size={16} /> Export
              </button>
              <button
                className="light-btn danger-text"
                onClick={() => setConfirmReset(true)}
              >
                <RotateCcw size={16} /> Reset
              </button>
            </div>
          </div>
          <div className="legend">
            <span>
              <i className="legend-empty" /> Not saved
            </span>
            <span>
              <i className="legend-done">
                <Check size={10} />
              </i>{" "}
              Saved
            </span>
            <span className="legend-note">Tap a saved box to undo it</span>
          </div>
          <div className="savings-board">
            {VALUES.map((value) => {
              const done = active.completed.includes(value);
              return (
                <button
                  key={value}
                  className={`amount-tile ${done ? "done" : ""}`}
                  aria-pressed={done}
                  onClick={() => toggleAmount(value)}
                >
                  <span>{money(value).replace("₹", "₹")}</span>
                  {done && <Check className="tile-check" size={14} />}
                </button>
              );
            })}
          </div>
          <div className="board-bottom">
            <span>{active.completed.length} of 100 amounts completed</span>
            <strong>{money(totalSaved)} saved</strong>
          </div>
        </section>

        <section className="lower-grid">
          <article className="panel">
            <div className="panel-title">
              <div>
                <span className="eyebrow">THE GROUP</span>
                <h3>Participant leaderboard</h3>
              </div>
              <Trophy size={20} />
            </div>
            {allStats.map((p, i) => (
              <div className="leader-row" key={p.id}>
                <div className="rank">{i + 1}</div>
                <div className="leader-info">
                  <strong>{p.name}</strong>
                  <div className="mini-track">
                    <span style={{ width: `${Math.min(p.percent, 100)}%` }} />
                  </div>
                </div>
                <div className="leader-amount">
                  <strong>{money(p.saved)}</strong>
                  <small>{p.count}/100 boxes</small>
                </div>
              </div>
            ))}
          </article>
          <article className="panel">
            <div className="panel-title">
              <div>
                <span className="eyebrow">RECENT ACTIVITY</span>
                <h3>{active.name}'s history</h3>
              </div>
              <CalendarDays size={20} />
            </div>
            {active.history.length ? (
              <div className="history-list">
                {[...active.history]
                  .reverse()
                  .slice(0, 8)
                  .map((h) => (
                    <div className="history-row" key={h.id}>
                      <div
                        className={`history-icon ${h.action === "Saved" ? "is-saved" : "is-removed"}`}
                      >
                        {h.action === "Saved" ? (
                          <Check size={15} />
                        ) : (
                          <X size={15} />
                        )}
                      </div>
                      <div className="history-info">
                        <strong>
                          {h.action} {money(h.amount)}
                        </strong>
                        <small>{h.date}</small>
                      </div>
                      <span
                        className={
                          h.action === "Saved" ? "positive" : "negative"
                        }
                      >
                        {h.action === "Saved" ? "+" : "−"}
                        {money(h.amount)}
                      </span>
                    </div>
                  ))}
              </div>
            ) : (
              <div className="empty-history">
                <CalendarDays size={25} />
                <strong>No activity yet</strong>
                <span>Tick a savings amount to start your history.</span>
              </div>
            )}
          </article>
        </section>
        <footer>
          <span>
            Saved on this device only · No account or internet connection
            required
          </span>
          <span>₹20 to ₹2,000 · 100 boxes · ₹1,01,000 goal</span>
        </footer>
      </main>

      {showAdd && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => e.target === e.currentTarget && setShowAdd(false)}
        >
          <form className="modal" onSubmit={addPerson}>
            <button
              type="button"
              className="modal-close"
              onClick={() => setShowAdd(false)}
            >
              <X size={18} />
            </button>
            <span className="eyebrow">NEW PARTICIPANT</span>
            <h2>Add a saver</h2>
            <p>
              Each person gets their own 100-box challenge and savings history.
            </p>
            <label htmlFor="new-name">Participant name</label>
            <input
              id="new-name"
              autoFocus
              maxLength="32"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Enter a name"
              required
            />
            <button className="modal-submit" type="submit">
              <Plus size={17} /> Add participant
            </button>
          </form>
        </div>
      )}
      {showPeople && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) =>
            e.target === e.currentTarget && setShowPeople(false)
          }
        >
          <div className="modal people-modal">
            <button
              type="button"
              className="modal-close"
              onClick={() => setShowPeople(false)}
            >
              <X size={18} />
            </button>
            <span className="eyebrow">SHARED DEVICE</span>
            <h2>Manage participants</h2>
            <p>Everyone's progress is stored locally in this browser.</p>
            {data.people.map((p) => (
              <div className="manage-row" key={p.id}>
                <button
                  onClick={() => {
                    setData((d) => ({ ...d, activeId: p.id }));
                    setShowPeople(false);
                  }}
                >
                  <strong>{p.name}</strong>
                  <small>
                    {money(p.completed.reduce((s, v) => s + v, 0))} saved
                  </small>
                </button>

                <div className="manage-actions">
                  <button
                    className="edit-btn"
                    title={`Edit ${p.name}`}
                    onClick={() => renamePerson(p)}
                  >
                    Edit name
                  </button>

                  <button
                    className="remove-btn"
                    title={`Remove ${p.name}`}
                    onClick={() => removePerson(p)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
            <button
              className="modal-submit"
              onClick={() => {
                setShowPeople(false);
                setShowAdd(true);
              }}
            >
              <Plus size={17} /> Add participant
            </button>
          </div>
        </div>
      )}
      {confirmReset && (
        <div className="modal-backdrop">
          <div className="modal">
            <button
              className="modal-close"
              onClick={() => setConfirmReset(false)}
            >
              <X size={18} />
            </button>
            <span className="eyebrow">RESET CHALLENGE</span>
            <h2>Start {active.name} over?</h2>
            <p>
              This clears all completed boxes and activity history for{" "}
              {active.name}. Other participants will not be affected.
            </p>
            <div className="modal-buttons">
              <button
                className="light-btn"
                onClick={() => setConfirmReset(false)}
              >
                Cancel
              </button>
              <button
                className="modal-submit reset-confirm"
                onClick={resetPerson}
              >
                Reset challenge
              </button>
            </div>
          </div>
        </div>
      )}
      {notice && <div className="toast">{notice}</div>}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
