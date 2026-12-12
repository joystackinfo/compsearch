import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { getToken, setToken, clearToken } from "./lib";

export type ListName = "saved" | "applied" | "hidden";

export type User = {
  email: string;
  role: "student" | "admin";
  grade?: number;
  birthYear?: number;
  birthMonth?: number;
  state?: string;
  saved: string[];
  applied: string[];
  hidden: string[];
};

type Ctx = {
  user: User | null;
  ready: boolean;
  login: (token: string) => Promise<void>;
  logout: () => void;
  reload: () => Promise<void>;
  setFlag: (list: ListName, id: string, on: boolean) => Promise<void>;
  clearHidden: () => Promise<void>;
};

const AuthCtx = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  const reload = useCallback(async () => {
    const t = getToken();
    if (!t) {
      setUser(null);
      setReady(true);
      return;
    }
    try {
      const res = await fetch("/api/me", { headers: { Authorization: `Bearer ${t}` } });
      if (!res.ok) throw new Error("bad");
      const d = (await res.json()) as Partial<User> & { email: string; role: "student" | "admin" };
      setUser({ ...d, saved: d.saved ?? [], applied: d.applied ?? [], hidden: d.hidden ?? [] });
    } catch {
      clearToken();
      setUser(null);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const login = async (token: string) => {
    setToken(token);
    await reload();
  };

  const logout = () => {
    clearToken();
    setUser(null);
  };

  const setFlag = async (list: ListName, id: string, on: boolean) => {
    setUser((u) => {
      if (!u) return u;
      const next = on ? Array.from(new Set([...u[list], id])) : u[list].filter((x) => x !== id);
      if (list === "saved") return { ...u, saved: next };
      if (list === "applied") return { ...u, applied: next };
      return { ...u, hidden: next };
    });
    try {
      const res = await fetch(`/api/me/${list}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify({ on }),
      });
      if (!res.ok) throw new Error("bad");
    } catch {
      await reload();
    }
  };

  const clearHidden = async () => {
    setUser((u) => (u ? { ...u, hidden: [] } : u));
    try {
      await fetch("/api/me/hidden", { method: "DELETE", headers: { Authorization: `Bearer ${getToken()}` } });
    } catch {
      await reload();
    }
  };

  return (
    <AuthCtx.Provider value={{ user, ready, login, logout, reload, setFlag, clearHidden }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth(): Ctx {
  const c = useContext(AuthCtx);
  if (!c) throw new Error("useAuth must be used inside AuthProvider");
  return c;
}

export function useNeedLogin() {
  const { user } = useAuth();
  const nav = useNavigate();
  return (msg: string): boolean => {
    if (user) return true;
    nav("/login", { state: { msg } });
    return false;
  };
}