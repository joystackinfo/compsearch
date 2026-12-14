import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { CLASSES, MONTHS, STATES, getToken, getViewed, clearViewed } from "../lib";
import type { Competition } from "../lib";

const YEARS = Array.from({ length: 22 }, (_, i) => 2016 - i);

export default function Profile() {
  const { user, ready, logout, reload, setFlag } = useAuth();
  const nav = useNavigate();
  const [all, setAll] = useState<Competition[]>([]);
  const [init, setInit] = useState(false);
  const [grade, setGrade] = useState("");
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const [state, setState] = useState("");
  const [msg, setMsg] = useState("");
  const [bad, setBad] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [pw, setPw] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (ready && !user) nav("/login", { state: { msg: "Log in to see your profile" } });
  }, [ready, user, nav]);

  useEffect(() => {
    if (user && !init) {
      setGrade(String(user.grade ?? ""));
      setYear(String(user.birthYear ?? ""));
      setMonth(String(user.birthMonth ?? ""));
      setState(user.state ?? "");
      setInit(true);
    }
  }, [user, init]);

  useEffect(() => {
    fetch("/api/competitions?sort=deadline")
      .then((res) => (res.ok ? res.json() : []))
      .then((d: Competition[]) => setAll(d))
      .catch(() => setAll([]));
  }, []);

  if (!user) return <p className="sub">Loading...</p>;

  const byId = new Map(all.map((c) => [c._id, c]));
  const history = getViewed()
    .map((id) => byId.get(id))
    .filter((c): c is Competition => !!c);
  const hidden = user.hidden
    .map((id) => byId.get(id))
    .filter((c): c is Competition => !!c);

  async function save(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    setBad(false);
    if (!grade || !year || !month || !state) {
      setBad(true);
      setMsg("Please fill in every box.");
      return;
    }
    try {
      const res = await fetch("/api/me", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify({ grade: Number(grade), birthYear: Number(year), birthMonth: Number(month), state }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBad(true);
        setMsg(data.error ?? "Could not save");
        return;
      }
      await reload();
      setMsg("Saved.");
    } catch {
      setBad(true);
      setMsg("Could not reach the server");
    }
  }

  async function removeAccount() {
    setMsg("");
    setBad(false);
    try {
      const res = await fetch("/api/me", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify({ password: pw }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBad(true);
        setMsg(data.error ?? "Could not delete");
        return;
      }
      clearViewed();
      logout();
      nav("/");
    } catch {
      setBad(true);
      setMsg("Could not reach the server");
    }
  }

  return (
    <div>
      <h2>Profile</h2>
      {msg && <p className={bad ? "warn" : "msg"}>{msg}</p>}

      <div className="stats">
        <div className="box"><strong>{user.saved.length}</strong><span className="muted">Saved</span></div>
        <div className="box"><strong>{user.applied.length}</strong><span className="muted">Applied</span></div>
        <div className="box"><strong>{getViewed().length}</strong><span className="muted">Viewed</span></div>
      </div>

      <form className="form box wideform" onSubmit={save}>
        <p className="muted" style={{ marginTop: 0 }}>{user.email}</p>
        <div className="fgrid">
          <div>
            <label htmlFor="grade">Class</label>
            <select id="grade" value={grade} onChange={(e) => setGrade(e.target.value)}>
              <option value="">Choose</option>
              {CLASSES.map(([name, g]) => <option key={name} value={g}>{name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="state">State</label>
            <select id="state" value={state} onChange={(e) => setState(e.target.value)}>
              <option value="">Choose</option>
              {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="year">Birth year</label>
            <select id="year" value={year} onChange={(e) => setYear(e.target.value)}>
              <option value="">Choose</option>
              {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="month">Birth month</label>
            <select id="month" value={month} onChange={(e) => setMonth(e.target.value)}>
              <option value="">Choose</option>
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
          </div>
        </div>
        <div className="btns">
          <button className="btn" type="submit">Save changes</button>
        </div>
      </form>

      <div className="box wideform">
        <div className="row">
          <h3 style={{ margin: 0 }}>View history</h3>
          {history.length > 0 && (
            <button className="b" onClick={() => { clearViewed(); setTick(tick + 1); }}>Clear</button>
          )}
        </div>
        {history.length === 0 && <p className="muted">Nothing viewed yet.</p>}
        {history.map((c) => (
          <div className="arow" key={c._id}>
            <Link to={`/c/${c._id}`}>{c.name}</Link>
          </div>
        ))}
        <p className="hint" style={{ textAlign: "left" }}>History is kept in this browser only.</p>
      </div>

      {hidden.length > 0 && (
        <div className="box wideform">
          <h3 style={{ marginTop: 0 }}>Hidden with Not for me</h3>
          {hidden.map((c) => (
            <div className="arow" key={c._id}>
              <span>{c.name}</span>
              <button className="b" onClick={() => void setFlag("hidden", c._id, false)}>Undo</button>
            </div>
          ))}
        </div>
      )}

      <div className="btns" style={{ marginTop: 18 }}>
        <button className="b" onClick={logout}>Log out</button>
                <button className="b" onClick={() => window.dispatchEvent(new Event("start-tour"))}>Replay tour</button>
      </div>

      {user.role === "student" && (
        <div className="box wideform">
          <h3 style={{ marginTop: 0 }}>Delete my account</h3>
          <p className="muted">
            This permanently deletes your email, details, and your saved, applied and hidden lists. It cannot be undone.
          </p>
          {confirmDel ? (
            <div>
              <label htmlFor="pw">Type your password to confirm</label>
              <input id="pw" type="password" className="paste" value={pw} onChange={(e) => setPw(e.target.value)} />
              <div className="btns">
                <button className="b" onClick={() => void removeAccount()}>Yes, delete everything</button>
                <button className="b" onClick={() => { setConfirmDel(false); setPw(""); }}>Cancel</button>
              </div>
            </div>
          ) : (
            <button className="b" onClick={() => setConfirmDel(true)}>Delete my account</button>
          )}
        </div>
      )}
    </div>
  );
}