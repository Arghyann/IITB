import { useQuery } from "@tanstack/react-query";
import { api, type Shuttle } from "../api";

export default function ShuttlePage() {
  const q = useQuery({ queryKey: ["shuttle"], queryFn: () => api<Shuttle>("/api/shuttle/"), refetchInterval: 4000 });
  if (q.isLoading) return <p>Loading…</p>;
  if (q.error) return <p role="alert" className="text-red-700">{(q.error as Error).message}</p>;
  const s = q.data!;
  return (
    <section aria-label="Shuttle status" className="max-w-md rounded-xl border bg-white p-5">
      <h2 className="mb-4 text-lg font-semibold">Shuttle status</h2>
      <dl className="space-y-3">
        <div><dt className="text-sm text-slate-500">Identifier</dt><dd data-testid="shuttle-id" className="font-medium">{s.identifier}</dd></div>
        <div><dt className="text-sm text-slate-500">Status</dt><dd data-testid="shuttle-status" className="font-medium capitalize">{s.status}</dd></div>
        <div>
          <dt className="text-sm text-slate-500">Battery</dt>
          <dd data-testid="shuttle-battery" className="font-medium">{s.battery_percent}%</dd>
          <div className="mt-1 h-2 w-full rounded bg-slate-200" role="progressbar" aria-valuenow={s.battery_percent} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-2 rounded bg-green-600" style={{ width: `${s.battery_percent}%` }} />
          </div>
        </div>
      </dl>
    </section>
  );
}
