import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { typeColors, daysLeft, fmtDate } from "../lib";
import type { Competition } from "../lib";
import { useAuth } from "../auth";

export default function Saved() {
  const { user, ready, setFlag } = useAuth();
  const nav = useNavigate();
  const [list, setList] = useState<Competition[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (ready && !user) nav("/login", { state: { msg: "Log in to see your saved competitions" } });
  }, [ready, user, nav]);

  useEffect(() => {
    fetch("/api/competitions?sort=deadline")
      .then((res) => {
        if (!res.ok) throw new Error("bad");
        return res.json();
      })
      .then((d: Competition[]) => {
        setList(d);
        setLoaded(true);
      })
      .catch(() => setError("Could not load your saved competitions"));
  }, []);

  if (!user) return <p className="sub">Loading...</p>;
  const mine = list.filter((c) => user.saved.includes(c._id));

  return (
    <div>
      <h2>Saved for later</h2>
      {error && <p className="warn">{error}</p>}
      {loaded && !error && mine.length === 0 && (
        <p className="muted">Nothing saved yet. Open a competition and tap Save.</p>
      )}
      <div className="grid">
        {mine.map((c) => {
          const color = typeColors[c.type] ?? "#94A3B8";
          const left = c.deadline ? daysLeft(c.deadline) : null;
          const applied = user.applied.includes(c._id);
          const resLeft = c.resultDate ? daysLeft(c.resultDate) : null;
          return (
            <div className="card" key={c._id}>
              <div className="cardtop">
                <Link className="name" to={`/c/${c._id}`}>{c.name}</Link>
                {applied && <span className="tag ok">Applied</span>}
              </div>
              <div className="chips">
                <span className="chip" style={{ color, borderColor: color }}>{c.type}</span>
                {left !== null && left >= 0 && (
                  <span className={left <= 14 ? "chip amber" : "chip green"}>{left} days left</span>
                )}
                {left !== null && left < 0 && <span className="chip">Closed</span>}
              </div>
              {applied && c.resultDate && resLeft !== null && resLeft >= 0 && (
                <p className="muted">Results in {resLeft} days ({fmtDate(c.resultDate)})</p>
              )}
              <div className="btns cardbtns">
                <button className="b" onClick={() => void setFlag("saved", c._id, false)}>Remove</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}