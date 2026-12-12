import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { getToken, typeColors } from "../lib";
import type { Competition } from "../lib";

const empty = {
  name: "", organizer: "", type: "essay", officialUrl: "",
  status: "active", info: "", checkOn: "",
  deadline: "", deadlineTime: "", deadlineTimezone: "UTC", resultDate: "",
  minAge: "", maxAge: "", ageCountedOn: "", minGrade: "", maxGrade: "",
  cost: "", prize: "Not listed", level: "secondary", notes: "",
};
type Fields = typeof empty;
type TL = { date: string; label: string };
const numeric = ["minAge", "maxAge", "minGrade", "maxGrade"];
const required = ["name", "organizer", "officialUrl"];
const noChecks = { theme: false, dates: false, eligibility: false, cost: false };
type CheckKey = keyof typeof noChecks;

const PROMPT = `Read the competition announcement I paste below. Reply with JSON only, no other words, using exactly these keys: name, organizer, type (one of: ${Object.keys(typeColors).join(", ")}), officialUrl, deadline (YYYY-MM-DD), deadlineTime (HH:MM, 24 hour), deadlineTimezone (UTC, WAT, ET or PT), resultDate (YYYY-MM-DD), minAge, maxAge (numbers), ageCountedOn (YYYY-MM-DD), minGrade, maxGrade (US grade numbers, SS1 is 10), level (secondary, university or all), notes (other rules as one text with line breaks, like Southern Nigeria only), cost, prize. Write "Not known" for anything the announcement does not say. Do not guess.\n\nAnnouncement:\n`;

function toFields(c: Competition): Fields {
  return {
    name: c.name, organizer: c.organizer, type: c.type, officialUrl: c.officialUrl,
    status: c.status ?? "active", info: c.info ?? "", checkOn: c.checkOn ?? "",
    deadline: c.deadline ?? "", deadlineTime: c.deadlineTime ?? "",
    deadlineTimezone: c.deadlineTimezone ?? "UTC", resultDate: c.resultDate ?? "",
    minAge: c.minAge?.toString() ?? "", maxAge: c.maxAge?.toString() ?? "",
    ageCountedOn: c.ageCountedOn ?? "",
    minGrade: c.minGrade?.toString() ?? "", maxGrade: c.maxGrade?.toString() ?? "",
    cost: c.cost ?? "", prize: c.prize ?? "Not listed",
    level: c.level ?? "secondary", notes: (c.notes ?? []).join("\n"),
  };
}

type Props = { editing: Competition | null; onSaved: () => void; onCancel: () => void };

export default function AddForm({ editing, onSaved, onCancel }: Props) {
  const [f, setF] = useState<Fields>(empty);
  const [tl, setTl] = useState<TL[]>([]);
  const [checked, setChecked] = useState(noChecks);
  const [msg, setMsg] = useState("");
  const [bad, setBad] = useState(false);
  const [pasted, setPasted] = useState("");
  const [demo, setDemo] = useState(false);
  const nextYear = f.status === "next-year";
  const allTicked = nextYear ? checked.dates : Object.values(checked).every(Boolean);
  const canSave = demo || allTicked;

  useEffect(() => {
    setF(editing ? toFields(editing) : empty);
    setTl(editing?.timeline ?? []);
    setChecked(noChecks);
  }, [editing]);

  useEffect(() => {
    fetch("/api/config")
      .then((res) => res.json())
      .then((d: { demo?: boolean }) => setDemo(!!d.demo))
      .catch(() => setDemo(false));
  }, []);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(PROMPT);
      setBad(false);
      setMsg("Prompt copied. Paste it into Claude or ChatGPT with the announcement.");
    } catch {
      setBad(true);
      setMsg("Copy was blocked by the browser.");
    }
  }

  function fill() {
    setBad(false);
    try {
      const clean = pasted.replace(/```json|```/g, "").trim();
      const data: unknown = JSON.parse(clean);
      if (typeof data !== "object" || data === null) throw new Error("bad");
      const next = { ...f };
      for (const key of Object.keys(empty) as (keyof Fields)[]) {
        const v = (data as Record<string, unknown>)[key];
        if ((typeof v === "string" || typeof v === "number") && String(v) !== "Not known") {
          next[key] = String(v);
        }
      }
      next.type = next.type.toLowerCase();
      if (!(next.type in typeColors)) next.type = "essay";
      next.level = next.level.toLowerCase();
      if (!["secondary", "university", "all"].includes(next.level)) next.level = "secondary";
      setF(next);
      setMsg("Form filled. Now check every field on the official page before ticking.");
    } catch {
      setBad(true);
      setMsg("That was not valid JSON. Ask the AI to reply with JSON only.");
    }
  }

  function inp(name: keyof Fields, label: string, type = "text") {
    return (
      <div>
        <label htmlFor={name}>{label}</label>
        <input id={name} type={type} value={f[name]} onChange={(e) => setF({ ...f, [name]: e.target.value })} />
      </div>
    );
  }

  function tick(key: CheckKey) {
    return (
      <label className="tick">
        <input type="checkbox" checked={checked[key]} onChange={(e) => setChecked({ ...checked, [key]: e.target.checked })} />
        I checked this on the official page
      </label>
    );
  }

  function setRow(i: number, part: Partial<TL>) {
    setTl(tl.map((t, j) => (j === i ? { ...t, ...part } : t)));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    setBad(false);
    const payload: Record<string, unknown> = { checked };
    for (const key of Object.keys(f) as (keyof Fields)[]) {
      if (key === "notes") {
        const lines = f.notes.split("\n").map((s) => s.trim()).filter(Boolean);
        if (lines.length > 0 || editing) payload.notes = lines;
        continue;
      }
      const v = f[key].trim();
      if (key === "deadlineTimezone" && !f.deadlineTime) {
        if (editing) payload[key] = null;
        continue;
      }
      if (v === "") {
        if (editing) payload[key] = required.includes(key) ? "" : null;
        continue;
      }
      payload[key] = numeric.includes(key) ? Number(v) : v;
    }
    payload.yearly = nextYear;
    payload.timeline = tl
      .filter((t) => t.date && t.label.trim())
      .map((t) => ({ date: t.date, label: t.label.trim() }));
    try {
      const res = await fetch(
        editing ? `/api/admin/competitions/${editing._id}` : "/api/admin/competitions",
        {
          method: editing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBad(true);
        setMsg(data.error ?? "Could not save");
        return;
      }
      setMsg(`Saved: ${data.name}`);
      setPasted("");
      onSaved();
    } catch {
      setBad(true);
      setMsg("Could not reach the server");
    }
  }

  return (
    <form className="box form wideform" onSubmit={submit}>
      <h2>{editing ? `Edit: ${editing.name}` : "Add a competition"}</h2>
      {msg && <p className={bad ? "warn" : "msg"}>{msg}</p>}

      {!editing && !nextYear && (
        <fieldset>
          <legend>Paste helper</legend>
          <p className="muted">1. Copy the prompt. 2. Paste it into Claude or ChatGPT with the announcement. 3. Paste the answer here.</p>
          <button type="button" className="b" onClick={copyPrompt}>Copy prompt</button>
          <textarea className="paste" rows={4} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Paste the AI answer here" />
          <button type="button" className="b" onClick={fill}>Fill the form</button>
        </fieldset>
      )}

      <fieldset>
        <legend>Kind</legend>
        <select id="status" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
          <option value="active">Open competition</option>
          <option value="next-year">Next year (yearly, not open now)</option>
        </select>
      </fieldset>

      <fieldset>
        <legend>Basics</legend>
        <div className="fgrid">
          {inp("name", "Name")}
          {inp("organizer", "Organizer")}
          <div>
            <label htmlFor="type">Type</label>
            <select id="type" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
              {Object.keys(typeColors).map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          {inp("officialUrl", "Official page link")}
        </div>
        {!nextYear && tick("theme")}
      </fieldset>

      {nextYear ? (
        <fieldset>
          <legend>Next year</legend>
          <label htmlFor="info">What we know</label>
          <textarea id="info" className="paste" rows={3} value={f.info} onChange={(e) => setF({ ...f, info: e.target.value })} placeholder="Held every year. The 2026 deadline was 23 Oct." />
          <div className="fgrid">{inp("checkOn", "Check again on", "date")}</div>
          {tick("dates")}
        </fieldset>
      ) : (
        <>
          <fieldset>
            <legend>Dates</legend>
            <div className="fgrid">
              {inp("deadline", "Last day to apply", "date")}
              {inp("deadlineTime", "Deadline time (optional)", "time")}
              <div>
                <label htmlFor="tz">Timezone</label>
                <select id="tz" value={f.deadlineTimezone} onChange={(e) => setF({ ...f, deadlineTimezone: e.target.value })}>
                  {["UTC", "WAT", "ET", "PT"].map((z) => <option key={z}>{z}</option>)}
                </select>
              </div>
              {inp("resultDate", "Result date (optional)", "date")}
            </div>
            <label>Timeline (optional)</label>
            {tl.map((t, i) => (
              <div className="tlrow" key={i}>
                <input type="date" value={t.date} onChange={(e) => setRow(i, { date: e.target.value })} />
                <input value={t.label} placeholder="Top 40 announced" onChange={(e) => setRow(i, { label: e.target.value })} />
                <button type="button" className="b" onClick={() => setTl(tl.filter((_, j) => j !== i))}>Remove</button>
              </div>
            ))}
            <button type="button" className="b" onClick={() => setTl([...tl, { date: "", label: "" }])}>Add a date</button>
            {tick("dates")}
          </fieldset>

          <fieldset>
            <legend>Who can enter</legend>
            <div className="fgrid">
              {inp("minAge", "Youngest age", "number")}
              {inp("maxAge", "Oldest age", "number")}
              {inp("ageCountedOn", "Age counted on (date)", "date")}
              <div>
                <label htmlFor="level">Level</label>
                <select id="level" value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}>
                  <option value="secondary">Secondary school</option>
                  <option value="university">University</option>
                  <option value="all">All students</option>
                </select>
              </div>
              {inp("minGrade", "Lowest grade (SS1 = 10)", "number")}
              {inp("maxGrade", "Highest grade (SS3 = 12)", "number")}
            </div>
            <label htmlFor="notes">Other rules (one per line)</label>
            <textarea id="notes" className="paste" rows={3} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Southern Nigeria only" />
            {tick("eligibility")}
          </fieldset>

          <fieldset>
            <legend>Cost and prize</legend>
            <div className="fgrid">
              {inp("cost", "Cost")}
              {inp("prize", "Prize (may say Not listed)")}
            </div>
            {tick("cost")}
          </fieldset>
        </>
      )}

      {demo && !allTicked && (
        <p className="warn">Demo mode: this will save as "To check" because not every box is ticked.</p>
      )}
      <div className="btns">
        <button className="btn" type="submit" disabled={!canSave}>
          {editing ? "Save changes" : "Save competition"}
        </button>
        {editing && <button type="button" className="b" onClick={onCancel}>Cancel edit</button>}
      </div>
      {!canSave && <p className="muted">Tick all the boxes to save.</p>}
    </form>
  );
}