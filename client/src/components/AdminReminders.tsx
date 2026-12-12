import { useEffect, useState } from "react";
import { getToken, fmtDate } from "../lib";

type Reminder = { _id: string; name: string; reason: string; due: string };
type Props = { refresh: number; onEdit: (id: string) => void };

export default function AdminReminders({ refresh, onEdit }: Props) {
  const [list, setList] = useState<Reminder[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/reminders", { headers: { Authorization: `Bearer ${getToken()}` } })
      .then((res) => {
        if (!res.ok) throw new Error("bad");
        return res.json();
      })
      .then((d: Reminder[]) => setList(d))
      .catch(() => setError("Could not load reminders"));
  }, [refresh]);

  return (
    <div className="box wideform">
      <h2>Check reminders ({list.length})</h2>
      {error && <p className="warn">{error}</p>}
      {!error && list.length === 0 && <p className="muted">Nothing needs checking right now.</p>}
      {list.map((r) => (
        <div className="arow" key={r._id}>
          <span className="info">
            {r.name}
            <small className="muted">
              {r.reason}
              {r.due ? ` (${fmtDate(r.due)})` : ""}
            </small>
          </span>
          <button className="b" onClick={() => onEdit(r._id)}>Open</button>
        </div>
      ))}
    </div>
  );
}