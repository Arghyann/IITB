import { useState, type FormEvent } from "react";
import Field from "../components/Field";
import { Logo, Spinner } from "../components/Icons";
import { useAuth } from "../auth";

export default function Login() {
  const { login } = useAuth();
  const [username, setU] = useState("");
  const [password, setP] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    try { await login(username, password); }
    catch (x) { setErr(x instanceof Error ? x.message : "Login failed."); }
    finally { setBusy(false); }
  }
  return (
    <div className="relative flex min-h-full items-center justify-center overflow-hidden px-4 py-12">
      {/* faint floor-grid backdrop */}
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[.35] [background-image:linear-gradient(rgb(var(--line))_1px,transparent_1px),linear-gradient(90deg,rgb(var(--line))_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]" />
      <div className="relative w-full max-w-sm animate-fade-in">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo size={40} />
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">Sign in to Warehouse</h1>
          <p className="mt-1 text-sm text-muted">Floor map, shuttle and stock operations</p>
        </div>
        <form onSubmit={submit} className="card p-6 shadow-xl shadow-black/10">
          <Field label="Username" value={username} onChange={(e) => setU(e.target.value)} autoComplete="username" autoFocus required />
          <Field label="Password" type="password" value={password} onChange={(e) => setP(e.target.value)} autoComplete="current-password" required />
          {err && <p role="alert" className="mb-4 rounded-lg border border-err/40 bg-err/10 px-3 py-2 text-sm text-err">{err}</p>}
          <button disabled={busy} className="btn-primary w-full py-2.5">
            {busy ? <><Spinner size={14} /> Signing in…</> : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
