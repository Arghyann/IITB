import { useState, type ReactNode } from "react";
import { Navigate, NavLink, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth";
import type { Role } from "./api";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import MapPage from "./pages/MapPage";
import ShuttlePage from "./pages/ShuttlePage";
import UsersPage from "./pages/UsersPage";

function Guard({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="p-6">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role))
    return <p role="alert" className="p-6 text-red-700">You do not have access to this page.</p>;
  return <>{children}</>;
}

function Shell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const link = ({ isActive }: { isActive: boolean }) =>
    `block rounded px-3 py-2 text-sm ${isActive ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-200"}`;
  const nav = (
    <>
      <NavLink to="/" end className={link} onClick={() => setOpen(false)}>Warehouse</NavLink>
      <NavLink to="/shuttle" className={link} onClick={() => setOpen(false)}>Shuttle</NavLink>
      {(user?.role === "admin" || user?.role === "auditor") &&
        <NavLink to="/dashboard" className={link} onClick={() => setOpen(false)}>Dashboard</NavLink>}
      {user?.role === "admin" &&
        <NavLink to="/users" className={link} onClick={() => setOpen(false)}>Users</NavLink>}
    </>
  );
  return (
    <div className="min-h-screen">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <h1 className="text-lg font-semibold">Warehouse</h1>
          <nav aria-label="Main" className="hidden gap-1 sm:flex">{nav}</nav>
          <div className="flex items-center gap-3 text-sm">
            <span data-testid="whoami">{user?.username} <span className="text-slate-500">({user?.role})</span></span>
            <button onClick={logout} className="rounded border px-3 py-1.5 hover:bg-slate-100">Log out</button>
            <button aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}
              className="rounded border px-3 py-1.5 sm:hidden">☰</button>
          </div>
        </div>
        {open && <nav aria-label="Mobile" className="space-y-1 border-t px-4 py-2 sm:hidden">{nav}</nav>}
      </header>
      <main className="mx-auto max-w-5xl p-4">{children}</main>
    </div>
  );
}

export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/" element={<Guard><Shell><MapPage /></Shell></Guard>} />
      <Route path="/shuttle" element={<Guard><Shell><ShuttlePage /></Shell></Guard>} />
      <Route path="/dashboard" element={<Guard roles={["admin", "auditor"]}><Shell><Dashboard /></Shell></Guard>} />
      <Route path="/users" element={<Guard roles={["admin"]}><Shell><UsersPage /></Shell></Guard>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
