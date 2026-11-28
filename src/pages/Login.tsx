import { useState, type FormEvent } from "react";
import Field from "../components/Field";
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
    <div className="mx-auto mt-16 max-w-sm px-4">
      <form onSubmit={submit} className="rounded-xl border bg-white p-6 shadow-sm">
        <h1 className="mb-4 text-xl font-semibold">Warehouse sign in</h1>
        <Field label="Username" value={username} onChange={(e) => setU(e.target.value)} autoComplete="username" required />
        <Field label="Password" type="password" value={password} onChange={(e) => setP(e.target.value)} autoComplete="current-password" required />
        {err && <p role="alert" className="mb-3 text-sm text-red-700">{err}</p>}
        <button disabled={busy} className="w-full rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-60">
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
