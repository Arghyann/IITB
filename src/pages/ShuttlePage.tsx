import { useQuery } from "@tanstack/react-query";
import { api, type Shuttle } from "../api";
import { IconBattery, IconShuttle } from "../components/Icons";
import { ErrorText, Loading, PageHeader, Panel } from "../components/Page";
import { OpCard } from "../components/Pipeline";
import { ago, useOps } from "../ops";

export default function ShuttlePage() {
  const q = useQuery({ queryKey: ["shuttle"], queryFn: () => api<Shuttle>("/api/shuttle/"), refetchInterval: 4000 });
  const { ops } = useOps();
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorText>{(q.error as Error).message}</ErrorText>;
  const s = q.data!;
  const tone = s.battery_percent > 50 ? "bg-ok" : s.battery_percent > 20 ? "bg-warn" : "bg-err";
  const healthy = /idle|ready|online|active|available/i.test(s.status);

  return (
    <div className="space-y-6">
      <PageHeader title="Shuttle" description="The single shuttle serving all 24 storage locations from A1." />
      <Panel title="Shuttle status" label="Shuttle status" aside={<span className="text-xs text-subtle">Updated {ago(s.updated_at)}</span>}>
        <dl className="grid grid-cols-1 gap-6 px-5 py-5 sm:grid-cols-3">
          <div>
            <dt className="mb-1.5 text-sm text-muted">Identifier</dt>
            <dd className="flex items-center gap-2 text-xl font-semibold">
              <IconShuttle size={18} className="text-brand" />
              <span data-testid="shuttle-id" className="font-mono">{s.identifier}</span>
            </dd>
          </div>
          <div>
            <dt className="mb-1.5 text-sm text-muted">Status</dt>
            <dd className="flex items-center gap-2 text-xl font-semibold">
              <span className={`h-2 w-2 rounded-full ${healthy ? "bg-ok" : "bg-warn"}`} aria-hidden />
              <span data-testid="shuttle-status" className="capitalize">{s.status}</span>
            </dd>
          </div>
          <div>
            <dt className="mb-1.5 flex items-center gap-1.5 text-sm text-muted"><IconBattery size={15} />Battery</dt>
            <dd data-testid="shuttle-battery" className="text-xl font-semibold tabular-nums">{s.battery_percent}%</dd>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-elev" role="progressbar" aria-label="Battery"
              aria-valuenow={s.battery_percent} aria-valuemin={0} aria-valuemax={100}>
              <div className={`h-full rounded-full ${tone}`} style={{ width: `${s.battery_percent}%` }} />
            </div>
          </div>
        </dl>
      </Panel>
      {ops[0] ? <OpCard op={ops[0]} /> : (
        <div className="card px-5 py-10 text-center">
          <IconShuttle size={24} className="mx-auto mb-3 text-subtle" />
          <p className="text-sm font-medium">No movements yet</p>
          <p className="mt-1 text-sm text-muted">Loads and unloads you start from the Warehouse page appear here as they run.</p>
        </div>
      )}
    </div>
  );
}
