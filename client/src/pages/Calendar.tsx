import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { typeColors, daysLeft, fmtDate } from "../lib";
import type { Competition } from "../lib";

type Ev = { date: string; label: string; c: Competition };
type Tab = "cal" | "up" | "ny";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const pad = (n: number) => String(n).padStart(2, "0");

export default function Calendar() {
  const now = new Date();
  const [list, setList] = useState<Competition[]>([]);
  const [ny, setNy] = useState<Competition[]>([]);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("cal");
  const [y, setY] = useState(now.getFullYear());
  const [m, setM] = useState(now.getMonth());

  useEffect(() => {
    fetch("/api/competitions?sort=deadline")
      .then((res) => {
        if (!res.ok) throw new Error("bad");
        return res.json();
      })
      .then((data: Competition[]) => setList(data))
      .catch(() => setError("Could not load the calendar"));
    fetch("/api/next-year")
      .then((res) => {
        if (!res.ok) throw new Error("bad");
        return res.json();
      })
      .then((data: Competition[]) => setNy(data))
      .catch(() => setError("Could not load the calendar"));
  }, []);

  const events: Ev[] = [];
  for (const c of list) {
    if (c.deadline) events.push({ date: c.deadline, label: "Deadline", c });
    if (c.resultDate) events.push({ date: c.resultDate, label: "Results", c });
    for (const t of c.timeline ?? []) events.push({ date: t.date, label: t.label, c });
  }
  events.sort((a, b) => (a.date < b.date ? -1 : 1));

  function move(step: number) {
    const d = new Date(y, m + step, 1);
    setY(d.getFullYear());
    setM(d.getMonth());
  }

  const first = (new Date(y, m, 1).getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const prefix = `${y}-${pad(m + 1)}`;
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const cells: ReactNode[] = [];
  for (let i = 0; i < first; i++) cells.push(<div key={`e${i}`} className="day off" />);
  for (let d = 1; d <= days; d++) {
    const key = `${prefix}-${pad(d)}`;
    cells.push(
      <div key={key} className={key === today ? "day today" : "day"}>
        {d}
        {events
          .filter((e) => e.date === key)
          .map((e, i) => (
            <Link
              key={e.c._id + e.label + i}
              to={`/c/${e.c._id}`}
              className="ev"
              style={{ background: typeColors[e.c.type] ?? "#94A3B8" }}
              title={`${e.c.name}: ${e.label}`}
            >
              {e.c.name}
            </Link>
          ))}
      </div>
    );
  }

  const thisMonth = events.filter((e) => e.date.startsWith(prefix));
  const upcoming = events.filter((e) => daysLeft(e.date) >= 0);

  function row(e: Ev, big: boolean, i: number) {
    const left = daysLeft(e.date);
    return (
      <div className="erow" key={e.c._id + e.label + e.date + i}>
        <span className="edate">{fmtDate(e.date)}</span>
        <span className="ename">
          <Link to={`/c/${e.c._id}`}>{e.c.name}</Link>
          <small className="muted">{e.label}</small>
        </span>
        {big && (
          <strong className={left <= 14 ? "edays amberText" : "edays greenText"}>{left} days</strong>
        )}
      </div>
    );
  }

  return (
    <div>
      <h2>Calendar</h2>
      <div className="tabs" data-tour="tabs">
        <button className={tab === "cal" ? "b on" : "b"} onClick={() => setTab("cal")}>Calendar</button>
        <button className={tab === "up" ? "b on" : "b"} onClick={() => setTab("up")}>Upcoming</button>
        <button className={tab === "ny" ? "b on" : "b"} onClick={() => setTab("ny")}>Next year</button>
      </div>
      {error && <p className="warn">{error}</p>}

      {tab === "cal" && (
        <div>
          <div className="lrow">
            <button className="b" onClick={() => move(-1)}>&lt;</button>
            <strong>{MONTHS[m]} {y}</strong>
            <button className="b" onClick={() => move(1)}>&gt;</button>
          </div>
          <div className="calgrid">
            {WEEK.map((w) => <div key={w} className="wk">{w}</div>)}
            {cells}
          </div>
          <h3>This month</h3>
          {thisMonth.length === 0 ? <p className="muted">No dates this month.</p> : thisMonth.map((e, i) => row(e, false, i))}
        </div>
      )}

      {tab === "up" && (
        <div className="box">
          {upcoming.length === 0 ? <p className="muted">Nothing coming up.</p> : upcoming.map((e, i) => row(e, true, i))}
        </div>
      )}

      {tab === "ny" && (
        <div className="grid">
          {ny.length === 0 && <p className="muted">Nothing here yet.</p>}
          {ny.map((c) => {
            const color = typeColors[c.type] ?? "#94A3B8";
            return (
              <div className="card" key={c._id}>
                <a className="name" href={c.officialUrl} target="_blank" rel="noopener noreferrer">{c.name}</a>
                <p>{c.organizer}</p>
                {c.info && <p>{c.info}</p>}
                <div className="chips">
                  <span className="chip" style={{ color, borderColor: color }}>{c.type}</span>
                  <span className="chip green">Yearly</span>
                  {c.checkOn && <span className="chip">Check again {fmtDate(c.checkOn)}</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}