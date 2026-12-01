import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { Link, Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./auth";
import type { Role } from "./api";
import { IconChart, IconChevron, IconGrid, IconLock, IconLogout, IconMenu, IconShuttle, IconUsers, IconX, Logo, Spinner } from "./components/Icons";
import { Loading } from "./components/Page";
import { useOps } from "./ops";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import MapPage from "./pages/MapPage";
import ShuttlePage from "./pages/ShuttlePage";
import UsersPage from "./pages/UsersPage";

function Guard({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="px-6"><Loading /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role))
    return (
      <Shell>
        <div role="alert" className="card mx-auto mt-10 max-w-md p-8 text-center">
          <IconLock size={28} className="mx-auto mb-3 text-subtle" />
          <p className="font-medium">You do not have access to this page.</p>
          <p className="mt-1 text-sm text-muted">Your role ({user.role}) cannot open this section.</p>
        </div>
      </Shell>
    );
  return <>{children}</>;
}

const NAV: { to: string; label: string; icon: ComponentType<{ size?: number }>; roles?: Role[]; section: string }[] = [
  { to: "/", label: "Warehouse", icon: IconGrid, section: "Operate" },
  { to: "/shuttle", label: "Shuttle", icon: IconShuttle, section: "Operate" },
  { to: "/dashboard", label: "Dashboard", icon: IconChart, roles: ["admin", "auditor"], section: "Insights" },
  { to: "/users", label: "Users", icon: IconUsers, roles: ["admin"], section: "Manage" },
];

function Sidebar({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  const { user, logout } = useAuth();
  const items = NAV.filter((n) => !n.roles || (user && n.roles.includes(user.role)));
  const sections = [...new Set(items.map((n) => n.section))];
  return (
    <div className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-panel transition-transform duration-200 md:static md:translate-x-0 md:visible
      ${open ? "translate-x-0" : "invisible -translate-x-full"}`}>
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-4">
        <Logo />
        <div className="min-w-0 leading-tight">
          <div className="truncate text-sm font-semibold">Main warehouse</div>
          <div className="text-xs text-subtle">Floor 1 · 5×5 grid</div>
        </div>
      </div>
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-4">
        {sections.map((s) => (
          <div key={s} className="mb-5">
            <div className="mb-1.5 px-3 text-xs font-medium text-subtle">{s}</div>
            {items.filter((n) => n.section === s).map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} end onClick={onNavigate}
                className={({ isActive }) => `mb-0.5 flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors
                  ${isActive ? "bg-elev font-medium text-fg" : "text-muted hover:bg-elev/60 hover:text-fg"}`}>
                <Icon size={16} />{label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="border-t border-line p-3">
        <button onClick={logout} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted hover:bg-elev hover:text-fg">
          <IconLogout size={16} />Log out
        </button>
      </div>
    </div>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { active } = useOps();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  const page = NAV.find((n) => n.to === pathname)?.label ?? "Warehouse";

  return (
    <div className="flex h-full">
      <Sidebar open={open} onNavigate={() => setOpen(false)} />
      {open && <div className="fixed inset-0 z-30 bg-black/50 md:hidden" onClick={() => setOpen(false)} />}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-bg px-4 md:px-6">
          <button aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}
            className="-ml-1 rounded-md p-1.5 text-muted hover:bg-elev md:hidden">{open ? <IconX size={18} /> : <IconMenu size={18} />}</button>
          <ol aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
            <li className="hidden text-muted sm:block">Main warehouse</li>
            <li className="hidden text-subtle sm:block"><IconChevron size={14} /></li>
            <li className="truncate font-medium">{page}</li>
          </ol>
          <div className="ml-auto flex items-center gap-3">
            {active && (
              <Link to="/" className="inline-flex animate-fade-in items-center gap-2 rounded-full border border-line2 px-3 py-1 text-xs font-medium hover:bg-elev">
                <Spinner size={13} className="text-accent" />
                <span className="hidden sm:inline">{active.kind === "load" ? "Load" : "Unload"} in progress</span>
                <IconChevron size={12} className="text-subtle" />
              </Link>
            )}
            <div data-testid="whoami" className="flex items-center gap-2 text-sm">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-elev text-xs font-semibold uppercase ring-1 ring-line2" aria-hidden>
                {user?.username.slice(0, 1)}
              </span>
              <span className="hidden max-w-[10rem] truncate sm:inline">{user?.username}</span>
              <span className="rounded-md border border-line2 px-1.5 py-0.5 text-xs capitalize text-muted">{user?.role}</span>
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">{children}</div>
        </main>
      </div>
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
