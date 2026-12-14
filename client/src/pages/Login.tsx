import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth";
import { CLASSES, MONTHS, STATES } from "../lib";

const YEARS = Array.from({ length: 22 }, (_, i) => 2016 - i);

export default function Login() {
  const nav = useNavigate();
    const loc = useLocation();
  const note = (loc.state as { msg?: string } | null)?.msg;
  const { login } = useAuth();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [grade, setGrade] = useState("");
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const [state, setState] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const up = mode === "up";

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (up && (!grade || !year || !month || !state)) {
      setError("Please choose your class, birth year, birth month and state.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(up ? "/api/auth/signup" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          up
            ? { email, password, grade: Number(grade), birthYear: Number(year), birthMonth: Number(month), state }
            : { email, password }
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Something went wrong");
        return;
      }
            if (up) {
        try {
          localStorage.setItem("tour", "pending");
        } catch {
          /* private mode: skip */
        }
      }
      await login(data.token);
      nav(data.role === "admin" ? "/admin" : "/");
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form box" onSubmit={submit}>
      <h2>{up ? "Create your account" : "Log in"}</h2>
            {note && <p className="muted">{note}</p>}
      {error && <p className="warn">{error}</p>}
      <label htmlFor="email">Email</label>
      <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <label htmlFor="password">{up ? "Password (8 or more characters)" : "Password"}</label>
      <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />

      {up && (
        <>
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
          <p className="muted">We only ask for what we need to show you the right competitions.</p>
          <p className="muted">
            By signing up you agree to our <Link to="/privacy">privacy page</Link>. If you are under 18, ask a parent, guardian or teacher first.
          </p>
        </>
      )}

      <div className="btns">
        <button className="btn" type="submit" disabled={busy}>{up ? "Sign up" : "Log in"}</button>
        <button type="button" className="b" onClick={() => { setMode(up ? "in" : "up"); setError(""); }}>
          {up ? "I have an account" : "Create an account"}
        </button>
      </div>
    </form>
  );
}