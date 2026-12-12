import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getToken } from "../lib";
import { useAuth } from "../auth";
import type { Competition } from "../lib";
import AddForm from "../components/AddForm";
import AdminList from "../components/AdminList";
import AdminReminders from "../components/AdminReminders";
import AdminReports from "../components/AdminReports";

type Tab = "comps" | "remind" | "reports";

export default function Admin() {
  const nav = useNavigate();
    const { logout } = useAuth();
  const [ok, setOk] = useState(false);
  const [tab, setTab] = useState<Tab>("comps");
  const [editing, setEditing] = useState<Competition | null>(null);
  const [all, setAll] = useState<Competition[]>([]);
  const [refresh, setRefresh] = useState(0);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetch("/api/admin/check", { headers: { Authorization: `Bearer ${getToken()}` } })
      .then((res) => {
        if (!res.ok) throw new Error("no");
        setOk(true);
      })
      .catch(() => nav("/login"));
  }, [nav]);

  useEffect(() => {
    if (!ok) return;
    fetch("/api/admin/competitions", { headers: { Authorization: `Bearer ${getToken()}` } })
      .then((res) => {
        if (!res.ok) throw new Error("bad");
        return res.json();
      })
      .then((d: Competition[]) => setAll(d))
      .catch(() => setMsg("Could not load the list"));
  }, [ok, refresh]);

  function startEdit(c: Competition) {
    setEditing(c);
    setTab("comps");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function remove(c: Competition) {
    if (!window.confirm(`Delete ${c.name}?`)) return;
    const res = await fetch(`/api/admin/competitions/${c._id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${getToken()}` },
    });
    setMsg(res.ok ? `Deleted: ${c.name}` : "Could not delete");
    if (res.ok) setRefresh((r) => r + 1);
  }

  if (!ok) return <p className="sub">Checking...</p>;

  return (
    <div>
      <h2>Admin</h2>
      <div className="tabs">
        <button className={tab === "comps" ? "b on" : "b"} onClick={() => setTab("comps")}>Competitions</button>
        <button className={tab === "remind" ? "b on" : "b"} onClick={() => setTab("remind")}>Reminders</button>
        <button className={tab === "reports" ? "b on" : "b"} onClick={() => setTab("reports")}>Reports</button>
        <button
          className="b"
          onClick={() => {
            logout();
            nav("/login");
          }}
        >
          Log out
        </button>
      </div>

      {tab === "comps" && (
        <>
          <AddForm
            editing={editing}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              setRefresh((r) => r + 1);
            }}
          />
          <AdminList list={all} msg={msg} onEdit={startEdit} onDelete={remove} />
        </>
      )}
      {tab === "remind" && (
        <AdminReminders
          refresh={refresh}
          onEdit={(id) => {
            const c = all.find((x) => x._id === id);
            if (c) startEdit(c);
          }}
        />
      )}
      {tab === "reports" && <AdminReports />}
    </div>
  );
}