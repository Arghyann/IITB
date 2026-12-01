import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api, ApiError, type Role, type User } from "../api";
import { useAuth } from "../auth";
import Field, { SelectField } from "../components/Field";
import { IconPlus } from "../components/Icons";
import Modal, { ModalActions } from "../components/Modal";
import { ErrorText, Loading, PageHeader, Panel } from "../components/Page";
import { useNotice } from "../components/Toast";
import { ago } from "../ops";

export default function UsersPage() {
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const notice = useNotice();
  const users = useQuery({ queryKey: ["users"], queryFn: () => api<User[]>("/api/users/") });
  const [creating, setCreating] = useState(false);
  const [resetFor, setResetFor] = useState<User | null>(null);

  const done = (text: string) => { notice({ kind: "ok", text }); qc.invalidateQueries({ queryKey: ["users"] }); };
  const fail = (e: Error) => notice({ kind: "err", text: e.message });

  const patch = useMutation({
    mutationFn: (v: { id: number; body: Partial<Pick<User, "role" | "is_active">> }) =>
      api(`/api/users/${v.id}/`, { method: "PATCH", body: v.body }),
    onSuccess: () => done("User updated."), onError: fail,
  });
  const remove = useMutation({
    mutationFn: (id: number) => api(`/api/users/${id}/`, { method: "DELETE" }),
    onSuccess: () => done("Access removed."), onError: fail,
  });

  if (users.isLoading) return <Loading />;
  if (users.error) return <ErrorText>{(users.error as Error).message}</ErrorText>;

  return (
    <div className="space-y-6">
      <PageHeader title="Users" description="Who can sign in, and what each role may do."
        actions={<button onClick={() => setCreating(true)} className="btn-primary"><IconPlus size={15} />Create user</button>} />
      <Panel title="Members" label="Members" aside={<span className="text-xs text-subtle">{users.data!.length} accounts</span>}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="users-table">
            <thead><tr><th className="th">Username</th><th className="th">Role</th><th className="th">Status</th><th className="th hidden md:table-cell">Joined</th><th className="th" /></tr></thead>
            <tbody>
              {users.data!.map((u) => {
                const self = u.id === me?.id;
                return (
                  <tr key={u.id} className="border-t border-line hover:bg-elev/40" data-testid={`user-${u.username}`}>
                    <td className="td">
                      <span className="flex items-center gap-2.5">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-elev text-xs font-semibold uppercase ring-1 ring-line2" aria-hidden>{u.username[0]}</span>
                        <span className="font-medium">{u.username}</span>{self && <span className="chip text-muted">you</span>}
                      </span>
                    </td>
                    <td className="td">
                      <select aria-label={`Role for ${u.username}`} value={u.role} disabled={self || !u.is_active}
                        onChange={(e) => patch.mutate({ id: u.id, body: { role: e.target.value as Role } })}
                        className="input w-auto py-1.5 pr-8">
                        <option value="admin">admin</option><option value="auditor">auditor</option><option value="technician">technician</option>
                      </select>
                    </td>
                    <td className="td whitespace-nowrap">
                      <span className="inline-flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${u.is_active ? "bg-ok" : "bg-subtle"}`} aria-hidden />
                        {u.is_active ? "Active" : "Access removed"}
                      </span>
                    </td>
                    <td className="td hidden whitespace-nowrap text-muted md:table-cell">{ago(u.date_joined)}</td>
                    <td className="td whitespace-nowrap text-right">
                      <span className="inline-flex gap-2">
                        <button onClick={() => setResetFor(u)} className="btn px-2.5 py-1.5 text-xs">Reset password</button>
                        {u.is_active && !self && (
                          <button onClick={() => remove.mutate(u.id)} className="btn-danger px-2.5 py-1.5 text-xs">Remove access</button>
                        )}
                        {!u.is_active && (
                          <button onClick={() => patch.mutate({ id: u.id, body: { is_active: true } })} className="btn px-2.5 py-1.5 text-xs">Restore</button>
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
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
        <SelectField label="Role" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>
          <option value="technician">technician</option><option value="auditor">auditor</option><option value="admin">admin</option>
        </SelectField>
        {errors._ && <ErrorText>{errors._[0]}</ErrorText>}
        <ModalActions>
          <button type="button" onClick={onClose} className="btn">Cancel</button>
          <button disabled={m.isPending} className="btn-primary">Create</button>
        </ModalActions>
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
        <p className="text-xs text-subtle">The user's active sessions are signed out.</p>
        <ModalActions>
          <button type="button" onClick={onClose} className="btn">Cancel</button>
          <button disabled={m.isPending} className="btn-primary">Set password</button>
        </ModalActions>
      </form>
    </Modal>
  );
}
