import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./auth";

type Step = { path: string; sel: string; text: string };
type Rect = { top: number; left: number; width: number; height: number };

const STEPS: Step[] = [
  { path: "/", sel: '[data-tour="search"]', text: "Search by name. Anyone can do this, even without an account." },
  { path: "/", sel: '[data-tour="refresh"]', text: "Refresh feed shows the cards in a fresh order. Nearest first puts the closest deadline on top." },
  { path: "/", sel: '[data-tour="card"]', text: "Tap a competition name to see its dates, rules and what is still to check." },
  { path: "/", sel: '[data-tour="save"]', text: "Save keeps a competition for later. Not for me hides it, and you can undo that in your profile." },
  { path: "/calendar", sel: '[data-tour="tabs"]', text: "Calendar shows every date. Upcoming counts the days left, and Next year lists the ones that come back." },
  { path: "", sel: '[data-tour="nav-saved"]', text: "Your saved competitions and your Applied badges live here." },
  { path: "", sel: '[data-tour="nav-profile"]', text: "Your profile decides your Age fits tag. You can replay this tour from there." },
];

export default function Tour() {
  const { user } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [i, setI] = useState(-1);
  const [box, setBox] = useState<Rect | null>(null);

  const end = useCallback(() => {
    setI(-1);
    setBox(null);
  }, []);

  const place = useCallback(() => {
    if (i < 0) return;
    const el = document.querySelector(STEPS[i].sel);
    if (!el) return;
    const r = el.getBoundingClientRect();
    setBox({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [i]);

  useEffect(() => {
    if (!user) return;
    let pending = false;
    try {
      pending = localStorage.getItem("tour") === "pending";
      if (pending) localStorage.removeItem("tour");
    } catch {
      /* private mode: skip */
    }
    if (pending) setI(0);
  }, [user]);

  useEffect(() => {
    const start = () => setI(0);
    window.addEventListener("start-tour", start);
    return () => window.removeEventListener("start-tour", start);
  }, []);

  useEffect(() => {
    if (!user && i >= 0) end();
  }, [user, i, end]);

  useEffect(() => {
    if (i < 0) return;
    const s = STEPS[i];
    if (s.path && loc.pathname !== s.path) {
      setBox(null);
      nav(s.path);
      return;
    }
    let tries = 0;
    const timer = window.setInterval(() => {
      tries++;
      const el = document.querySelector(s.sel);
      if (el) {
        window.clearInterval(timer);
        el.scrollIntoView({ block: "center" });
        window.setTimeout(place, 60);
      } else if (tries > 25) {
        window.clearInterval(timer);
        setI((n) => (n + 1 < STEPS.length ? n + 1 : -1));
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [i, loc.pathname, nav, place]);

  useEffect(() => {
    if (i < 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") end();
    };
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [i, place, end]);

  function next() {
    setBox(null);
    setI(i + 1 < STEPS.length ? i + 1 : -1);
  }

  if (i < 0 || !box) return null;
  const below = box.top + box.height + 190 < window.innerHeight;
  const tipTop = below ? box.top + box.height + 14 : Math.max(8, box.top - 160);
  const tipLeft = Math.max(8, Math.min(box.left, window.innerWidth - 300));

  return (
    <div className="tour" role="dialog" aria-label="Quick tour">
      <div
        className="ring"
        style={{ top: box.top - 4, left: box.left - 4, width: box.width + 8, height: box.height + 8 }}
      />
      <div className="tip" style={{ top: tipTop, left: tipLeft }}>
        <p>{STEPS[i].text}</p>
        <div className="btns">
          <button className="btn" onClick={next}>{i === STEPS.length - 1 ? "Done" : "Next"}</button>
          <button className="b" onClick={end}>Skip</button>
        </div>
        <small className="muted">{i + 1} of {STEPS.length}</small>
      </div>
    </div>
  );
}