import { BrowserRouter, Routes, Route, NavLink, Link } from "react-router-dom";
import Home from "./pages/Home";
import Detail from "./pages/Detail";
import Calendar from "./pages/Calendar";
import Login from "./pages/Login";
import Admin from "./pages/Admin";
import Saved from "./pages/Saved";
import { AuthProvider, useAuth } from "./auth";

function NotFound() {
  return (
    <div className="center">
      <h2>We could not find that page</h2>
      <p className="muted">It may have moved, or the link is wrong.</p>
      <Link className="btn" to="/">Go home</Link>
    </div>
  );
}

function Nav() {
  const { user, logout } = useAuth();
  return (
    <nav className="nav">
      <NavLink to="/" className="logo">
        Comp<span>Search</span>
      </NavLink>
      <NavLink to="/" end className="l">Home</NavLink>
      <NavLink to="/calendar" className="l">Calendar</NavLink>
      {user && <NavLink to="/saved" className="l">Saved</NavLink>}
      {user?.role === "admin" && <NavLink to="/admin" className="l">Admin</NavLink>}
      {user ? (
        <button className="b" onClick={logout}>Log out</button>
      ) : (
        <NavLink to="/login" className="l">Log in</NavLink>
      )}
    </nav>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Nav />
        <main className="wrap">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/c/:id" element={<Detail />} />
            <Route path="/calendar" element={<Calendar />} />
            <Route path="/login" element={<Login />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/saved" element={<Saved />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
      </BrowserRouter>
    </AuthProvider>
  );
}