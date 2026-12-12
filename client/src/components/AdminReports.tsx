import { useEffect, useState } from "react";
import { getToken } from "../lib";

type Report = {
  _id: string;
  text: string;
  resolved: boolean;
  createdAt: string;
  competition: { name: string } | null;
};

export default function AdminReports() {
  const [list, setList] = useState<Report[]>([]);
  const [error, setError] = useState("");
  const [n, setN] = useState(0);
  const headers = { Authorization: `Bearer ${getToken()}` };

  useEffect(() => {
    fetch("/api/admin/reports", { headers: { Authorization: `Bearer ${getToken()}` } })
      .then((res) => {
        if (!res.ok) throw new Error("bad");
        return res.json();
      })
      .then((d: Report[]) => setList(d))
      .catch(() => setError("Could not load reports"));
  }, [n]);

  async function act(url: string, method: string) {
    await fetch(url, { method, headers });
    setN(n + 1);
  }

  return (
    <div className="box wideform">
      <h2>Reports ({list.length})</h2>
      {error && <p className="warn">{error}</p>}
      {!error && list.length === 0 && <p className="muted">No reports yet.</p>}
      {list.map((r) => (
        <div className="arow" key={r._id}>
          <span className="info">
            <strong>{r.competition?.name ?? "(deleted competition)"}</strong>
            <span>{r.text}</span>
            <small className="muted">
              {new Date(r.createdAt).toLocaleDateString("en-GB")}
              {r.resolved ? " | resolved" : ""}
            </small>
          </span>
          <span className="btns">
            <button className="b" onClick={() => act(`/api/admin/reports/${r._id}/resolve`, "PUT")}>
              {r.resolved ? "Reopen" : "Resolve"}
            </button>
            <button className="b" onClick={() => act(`/api/admin/reports/${r._id}`, "DELETE")}>Delete</button>
          </span>
        </div>
      ))}
    </div>
  );
}