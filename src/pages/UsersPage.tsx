import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api, ApiError, type Role, type User } from "../api";
import { useAuth } from "../auth";
import Field from "../components/Field";
import Modal from "../components/Modal";
import Toast, { type Notice } from "../components/Toast";

export default function UsersPage() {
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const users = useQuery({ queryKey: ["users"], queryFn: () => api<User[]>("/api/users/") });
  const [notice, setNotice] = useState<Notice | null>(null);
  const [creating, setCreating] = useState(false);
  const [resetFor, setResetFor] = useState<User | null>(null);

  const done = (text: string) => { setNotice({ kind: "ok", text }); qc.invalidateQueries({ queryKey: ["users"] }); };
  const fail = (e: Error) => setNotice({ kind: "err", text: e.message });

  const patch = useMutation({
    mutationFn: (v: { id: number; body: Partial<Pick<User, "role" | "is_active">> }) =>
      api(`/api/users/${v.id}/`, { method: "PATCH", body: v.body }),
    onSuccess: () => done("User updated."), onError: fail,
  });
  const remove = useMutation({
    mutationFn: (id: number) => api(`/api/users/${id}/`, { method: "DELETE" }),
    onSuccess: () => done("Access removed."), onError: fail,
  });

  if (users.isLoading) return <p>Loading…</p>;
  if (users.error) return <p role="alert" className="text-red-700">{(users.error as Error).message}</p>;

  return (
    <div>
      <Toast notice={notice} onClose={() => setNotice(null)} />
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Users</h2>
        <button onClick={() => setCreating(true)} className="rounded bg-slate-900 px-4 py-2 text-white">Create user</button>
      </div>
      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full text-sm" data-testid="users-table">
          <thead><tr className="text-left text-slate-500"><th className="p-2">Username</th><th>Role</th><th>Status</th><th /></tr></thead>
          <tbody>
            {users.data!.map((u) => {
              const self = u.id === me?.id;
              return (
                <tr key={u.id} className="border-t" data-testid={`user-${u.username}`}>
                  <td className="p-2">{u.username}{self && " (you)"}</td>
                  <td>
                    <select aria-label={`Role for ${u.username}`} value={u.role} disabled={self || !u.is_active}
                      onChange={(e) => patch.mutate({ id: u.id, body: { role: e.target.value as Role } })}
                      className="rounded border px-2 py-1">
                      <option value="admin">admin</option><option value="auditor">auditor</option><option value="technician">technician</option>
                    </select>
                  </td>
                  <td>{u.is_active ? "Active" : "Access removed"}</td>
                  <td className="space-x-2 whitespace-nowrap p-2 text-right">
                    <button onClick={() => setResetFor(u)} className="rounded border px-2 py-1">Reset password</button>
                    {u.is_active && !self && (
                      <button onClick={() => remove.mutate(u.id)} className="rounded border border-red-600 px-2 py-1 text-red-700">Remove access</button>
                    )}
                    {!u.is_active && (
                      <button onClick={() => patch.mutate({ id: u.id, body: { is_active: true } })} className="rounded border px-2 py-1">Restore</button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {creating && <CreateDialog onClose={() => setCreating(false)} onDone={() => { setCreating(false); done("User created."); }} />}
      {resetFor && <ResetDialog user={resetFor} onClose={() => setResetFor(null)} onDone={() => { setResetFor(null); done("Password updated."); }} />}
    </div>
  );
}

function CreateDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ username: "", password: "", role: "technician" as Role });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const m = useMutation({
    mutationFn: () => api("/api/users/", { method: "POST", body: f }),
    onSuccess: onDone,
    onError: (e) => setErrors(e instanceof ApiError ? { ...e.errors, ...(Object.keys(e.errors).length ? {} : { _: [e.message] }) } : { _: ["Unexpected error."] }),
  });
  const submit = (e: FormEvent) => { e.preventDefault(); setErrors({}); m.mutate(); };
  return (
    <Modal title="Create user" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Username" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} error={errors.username?.[0]} required />
        <Field label="Password" type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} error={errors.password?.[0]} autoComplete="new-password" required />
        <label className="mb-3 block text-sm"><span className="mb-1 block font-medium">Role</span>
          <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })} className="w-full rounded border px-3 py-2">
            <option value="technician">technician</option><option value="auditor">auditor</option><option value="admin">admin</option>
          </select></label>
        {errors._ && <p role="alert" className="mb-3 text-sm text-red-700">{errors._[0]}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded border px-4 py-2">Cancel</button>
          <button disabled={m.isPending} className="rounded bg-slate-900 px-4 py-2 text-white">Create</button>
        </div>
      </form>
    </Modal>
  );
}

function ResetDialog({ user, onClose, onDone }: { user: User; onClose: () => void; onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const m = useMutation({
    mutationFn: () => api(`/api/users/${user.id}/password/`, { method: "POST", body: { password } }),
    onSuccess: onDone,
    onError: (e) => setErr(e instanceof ApiError ? (e.errors.password?.[0] ?? e.message) : "Unexpected error."),
  });
  return (
    <Modal title={`Reset password: ${user.username}`} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); setErr(""); m.mutate(); }}>
        <Field label="New password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} error={err} autoComplete="new-password" required />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded border px-4 py-2">Cancel</button>
          <button disabled={m.isPending} className="rounded bg-slate-900 px-4 py-2 text-white">Set password</button>
        </div>
      </form>
    </Modal>
  );
}
