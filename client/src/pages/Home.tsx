import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { typeColors, daysLeft, isVerified, ageStatus, classFits, CLASSES, MONTHS } from "../lib";
import type { Competition, Birth } from "../lib";
import { useAuth, useNeedLogin } from "../auth";

const YEARS = Array.from({ length: 14 }, (_, i) => 2016 - i);

function hs(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

function loadBirth(): { year: string; month: string } {
  try {
    const raw = localStorage.getItem("birth");
    if (!raw) return { year: "", month: "" };
    const b = JSON.parse(raw) as { year?: string; month?: string };
    return { year: b.year ?? "", month: b.month ?? "" };
  } catch {
    return { year: "", month: "" };
  }
}

export default function Home() {
  const { user, setFlag, clearHidden } = useAuth();
  const need = useNeedLogin();
  const [list, setList] = useState<Competition[]>([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [q, setQ] = useState("");
  const [type, setType] = useState("all");
  const [order, setOrder] = useState<"near" | "mix">("near");
  const [seed, setSeed] = useState(0);
  const [by, setBy] = useState(loadBirth().year);
  const [bm, setBm] = useState(loadBirth().month);
  const [hideNo, setHideNo] = useState(false);
  const [onlyClass, setOnlyClass] = useState(false);

  const hidden = user?.hidden ?? [];
  const saved = user?.saved ?? [];

  useEffect(() => {
    fetch("/api/competitions?open=true&sort=deadline")
      .then((res) => {
        if (!res.ok) throw new Error("Server error");
        return res.json();
      })
      .then((data: Competition[]) => {
        setList(data);
        setLoaded(true);
      })
      .catch(() => setError("Could not load competitions"));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("birth", JSON.stringify({ year: by, month: bm }));
    } catch {
      /* private mode: skip saving */
    }
  }, [by, bm]);

  const fromProfile: Birth | null =
    user && user.birthYear && user.birthMonth ? { year: user.birthYear, month: user.birthMonth } : null;
  const fromBox: Birth | null = by && bm ? { year: Number(by), month: Number(bm) } : null;
  const birth: Birth | null = user ? fromProfile : fromBox;
  const grade = user?.grade;
  const className = CLASSES.find(([, g]) => g === grade)?.[0];

  const types = Array.from(new Set(list.map((c) => c.type)));
  const hasUnchecked = list.some((c) => !isVerified(c));
  const hiddenHere = list.filter((c) => hidden.includes(c._id)).length;

  const shown = list
    .filter((c) => !hidden.includes(c._id))
    .filter((c) => c.name.toLowerCase().includes(q.toLowerCase()))
    .filter((c) => type === "all" || c.type === type)
    .filter((c) => !(hideNo && ageStatus(c, birth) === "no"))
    .filter((c) => !(onlyClass && grade !== undefined && !classFits(c, grade)))
    .sort((a, b) =>
      order === "near"
        ? (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999")
        : hs(a._id + seed) - hs(b._id + seed)
    );

  return (
    <div>
      <h1>
        Comp<span>Search</span>
      </h1>
      <p className="sub">Competitions you can really enter.</p>
      {hasUnchecked && (
        <p className="demo">Demo version: cards marked "To check" have not been verified on the official page yet.</p>
      )}

      <div className="panel">
        {user ? (
          <>
            <span className="muted">
              Showing competitions for {className ?? "your class"}
              {user.birthYear && user.birthMonth ? `, born ${MONTHS[user.birthMonth - 1]} ${user.birthYear}` : ""}.
            </span>
            <Link to="/profile">Edit profile</Link>
          </>
        ) : (
          <>
            <span className="muted">Your birth year and month:</span>
            <select aria-label="Birth year" value={by} onChange={(e) => setBy(e.target.value)}>
              <option value="">Year</option>
              {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <select aria-label="Birth month" value={bm} onChange={(e) => setBm(e.target.value)}>
              <option value="">Month</option>
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
          </>
        )}
        {birth && (
          <label className="tick">
            <input type="checkbox" checked={hideNo} onChange={(e) => setHideNo(e.target.checked)} />
            Hide where age is not met
          </label>
        )}
        {user && grade !== undefined && (
          <label className="tick">
            <input type="checkbox" checked={onlyClass} onChange={(e) => setOnlyClass(e.target.checked)} />
            Only my class
          </label>
        )}
        {!user && <small className="muted">Log in to remember this and filter by class.</small>}
      </div>

      <input data-tour="search" className="search"
        placeholder="Search competitions"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />

      <div className="tools">
        <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="all">All types</option>
          {types.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <button className={order === "near" ? "b on" : "b"} onClick={() => setOrder("near")}>Nearest first</button>
        <button
          data-tour="refresh"
          className={order === "mix" ? "b on" : "b"}
          onClick={() => { setOrder("mix"); setSeed((s) => s + 1); }}
        >
          Refresh feed
        </button>
      </div>

      {!loaded && !error && <p className="sub">Loading competitions...</p>}
      {error && <p className="warn">{error}</p>}
      {loaded && !error && list.length === 0 && <p className="sub">No competitions to show yet. Check back soon.</p>}
      {list.length > 0 && shown.length === 0 && <p className="sub">No competitions match.</p>}

      <div className="grid">
        {shown.map((c, i) => {
          const color = typeColors[c.type] ?? "#94A3B8";
          const left = c.deadline ? daysLeft(c.deadline) : null;
          const st = ageStatus(c, birth);
          const classNo = grade !== undefined && !classFits(c, grade);
          const isSaved = saved.includes(c._id);
          return (
            <div className={st === "no" ? "card dim" : "card"} key={c._id} style={{ animationDelay: `${i * 80}ms` }}>
              <div className="cardtop">
              <Link className="name" to={`/c/${c._id}`} data-tour={i === 0 ? "card" : undefined}>{c.name}</Link>
                {st === "fits" && <span className="tag ok">Age fits</span>}
                {st === "no" && <span className="tag no">Age not met</span>}
              </div>
              <p>{c.organizer}</p>
              <div className="chips">
                <span className="chip" style={{ color, borderColor: color }}>{c.type}</span>
                {left !== null && (
                  <span className={left <= 14 ? "chip amber" : "chip green"}>{left} days left</span>
                )}
                {!isVerified(c) && <span className="chip amber">To check</span>}
                {classNo && <span className="chip amber">Not for your class</span>}
                {c.notes && c.notes.length > 0 && (
  <span className="chip note" title={c.notes.join(". ")}>
    {c.notes.length > 1 ? `${c.notes.length} extra rules` : c.notes[0]}
  </span>
)}
              </div>
              <div className="btns cardbtns">
                <button data-tour={i === 0 ? "save" : undefined} className={isSaved ? "b on" : "b"}
                  onClick={() => {
                    if (need("Log in to save competitions")) void setFlag("saved", c._id, !isSaved);
                  }}
                >
                  {isSaved ? "Saved" : "Save"}
                </button>
                <button
                  className="b"
                  onClick={() => {
                    if (need("Log in to hide competitions")) void setFlag("hidden", c._id, true);
                  }}
                >
                  Not for me
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {hiddenHere > 0 && (
        <p className="hint">
          {hiddenHere} hidden.{" "}
          <button className="b" onClick={() => void clearHidden()}>Bring back</button>
        </p>
      )}
    </div>
  );
}