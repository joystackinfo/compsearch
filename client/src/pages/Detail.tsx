import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { typeColors, daysLeft, fmtDate, addViewed } from "../lib";
import type { Competition } from "../lib";
import { useAuth, useNeedLogin } from "../auth";

const levels: Record<string, string> = {
  secondary: "Secondary school",
  university: "University",
  all: "All students",
};

const names: Record<string, string> = {
  dates: "Dates",
  eligibility: "Who can enter",
  theme: "Theme and format",
  cost: "Cost",
};
const keys = ["dates", "eligibility", "theme", "cost"] as const;

export default function Detail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user, setFlag } = useAuth();
  const need = useNeedLogin();
  const [c, setC] = useState<Competition | null>(null);
  const [error, setError] = useState("");
  const [rp, setRp] = useState(false);
  const [rtext, setRtext] = useState("");
  const [rmsg, setRmsg] = useState("");
  const [rbad, setRbad] = useState(false);

  useEffect(() => {
    fetch(`/api/competitions/${id}`)
      .then((res) => {
        if (!res.ok) throw new Error("not found");
        return res.json();
      })
       .then((data: Competition) => {
        setC(data);
        addViewed(data._id);
      })
      .catch(() => setError("We could not find that competition."));
  }, [id]);

  if (error) return <p className="warn">{error}</p>;
  if (!c) return <p className="sub">Loading...</p>;

  const color = typeColors[c.type] ?? "#94A3B8";
  const left = c.deadline ? daysLeft(c.deadline) : null;
  const ages =
    c.minAge != null && c.maxAge != null ? `${c.minAge} to ${c.maxAge}`
    : c.maxAge != null ? `Up to ${c.maxAge}`
    : c.minAge != null ? `${c.minAge} and above`
    : "No age limit listed";
  const todo = keys.filter((k) => !(c.checked && c.checked[k]));
  const isSaved = !!user?.saved.includes(c._id);
  const applied = !!user?.applied.includes(c._id);
  const resLeft = c.resultDate ? daysLeft(c.resultDate) : null;

  async function sendReport() {
    setRbad(false);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ competitionId: c?._id, text: rtext }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setRbad(true);
        setRmsg(data.error ?? "Could not send");
        return;
      }
      setRmsg("Thank you. The owner will check it.");
      setRtext("");
      setRp(false);
    } catch {
      setRbad(true);
      setRmsg("Could not reach the server");
    }
  }

  return (
    <div>
      <Link to="/">&lt; Back</Link>
      <div className="box">
        <h2>{c.name}</h2>
        <p className="muted">by {c.organizer}</p>
        <div className="chips">
          <span className="chip" style={{ color, borderColor: color }}>{c.type}</span>
          {left !== null && (
            <span className={left <= 14 ? "chip amber" : "chip green"}>{left} days left</span>
          )}
          {todo.length > 0 && <span className="chip amber">To check</span>}
        </div>
        <div className="btns">
          <a className="btn" href={c.officialUrl} target="_blank" rel="noopener noreferrer">
            Apply now
          </a>
          <button
            className={isSaved ? "b on" : "b"}
            onClick={() => {
              if (need("Log in to save competitions")) void setFlag("saved", c._id, !isSaved);
            }}
          >
            {isSaved ? "Saved" : "Save for later"}
          </button>
          <button
            className={applied ? "b on" : "b"}
            onClick={() => {
              if (need("Log in to track your applications")) void setFlag("applied", c._id, !applied);
            }}
          >
            {applied ? "Applied" : "I applied"}
          </button>
          <button
            className="b"
            onClick={() => {
              if (need("Log in to hide competitions")) {
                void setFlag("hidden", c._id, true);
                nav("/");
              }
            }}
          >
            Not for me
          </button>
        </div>
        {applied && c.resultDate && resLeft !== null && (
          <p className="msg">
            {resLeft >= 0 ? `Results in ${resLeft} days (${fmtDate(c.resultDate)})` : `Results were due on ${fmtDate(c.resultDate)}`}
          </p>
        )}
        {applied && !c.resultDate && <p className="muted">Applied. No result date is listed.</p>}
      </div>

      <div className="box">
        <div className="lrow"><span>Deadline</span><span>{c.deadline ? fmtDate(c.deadline) : "Not set"}</span></div>
        <div className="lrow"><span>Ages</span><span>{ages}</span></div>
        {c.level && (
          <div className="lrow"><span>Level</span><span>{levels[c.level] ?? c.level}</span></div>
        )}
        {c.notes && c.notes.length > 0 && (
          <div className="lrow"><span>Other rules</span><span>{c.notes.join(", ")}</span></div>
        )}
        <div className="lrow"><span>Cost</span><span>{c.cost ?? "To check"}</span></div>
        <div className="lrow"><span>Prize</span><span>{c.prize ?? "Not listed"}</span></div>
      </div>

      {c.timeline && c.timeline.length > 0 && (
        <div className="box">
          <h3 style={{ marginTop: 0 }}>Timeline</h3>
          {c.timeline.map((t, i) => (
            <div className="lrow" key={i}><span>{fmtDate(t.date)}</span><span>{t.label}</span></div>
          ))}
        </div>
      )}

      {todo.length > 0 && (
        <div className="box">
          <h3 style={{ marginTop: 0 }}>Still to check</h3>
          <p className="muted">These have not been verified on the official page yet:</p>
          <ul>{todo.map((k) => <li key={k}>{names[k]}</li>)}</ul>
        </div>
      )}

      <div className="box">
        <p style={{ margin: 0 }}>
          Source: <a href={c.officialUrl} target="_blank" rel="noopener noreferrer">official page</a>
        </p>
        <p className="muted">Last checked {fmtDate(c.lastChecked)}</p>
        {rmsg && <p className={rbad ? "warn" : "msg"}>{rmsg}</p>}
        {rp ? (
          <div>
            <textarea className="paste" rows={3} value={rtext} onChange={(e) => setRtext(e.target.value)} placeholder="What is wrong?" />
            <div className="btns">
              <button className="b" onClick={sendReport}>Send report</button>
              <button className="b" onClick={() => setRp(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <button className="b" onClick={() => { setRp(true); setRmsg(""); }}>Report a mistake</button>
        )}
      </div>
    </div>
  );
}