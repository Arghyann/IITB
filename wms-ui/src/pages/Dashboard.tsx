import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, type Dashboard as D, type Pallet } from "../api";
import { ErrorText, Loading, Metric, PageHeader, Panel } from "../components/Page";
import { ago } from "../ops";

const fmt = (s: string) => new Date(s).toLocaleString();
const OCC = "#1673ff";


export default function Dashboard() {
  const q = useQuery({ queryKey: ["dashboard"], queryFn: () => api<D>("/api/dashboard/"), refetchInterval: 4000 });
  const pallets = useQuery({ queryKey: ["pallets"], queryFn: () => api<Pallet[]>("/api/pallets/?status=stored"), refetchInterval: 4000 });
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorText>{(q.error as Error).message}</ErrorText>;
  const d = q.data!;

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" description="Occupancy, stock and recent activity across the floor." />

      <Panel title="Right now" label="Current totals">
        <div className="grid grid-cols-2 gap-6 px-5 py-4 sm:grid-cols-4">
          <Metric label="Occupied" testId="stat-occupied">{d.occupied}</Metric>
          <Metric label="Free" testId="stat-free">{d.free}</Metric>
          <Metric label="Utilisation" testId="stat-util">{d.utilization_percent}%</Metric>
          <Metric label="Units in stock" testId="stat-units">{d.total_units}</Metric>
        </div>
      </Panel>

      <Panel title="Occupancy, last 7 days" label="Occupancy history" aside={
        <span className="flex gap-3 text-xs text-muted">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: OCC }} />Occupied</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: "rgb(var(--subtle) / .45)" }} />Free</span>
        </span>}>
        <div className="px-5 pt-4">
          <p className="mb-3 text-xs text-subtle">
            One bar per UTC day: occupied storage locations at end of day vs. free capacity ({d.capacity} total).
            Today's bar is live; earlier days in the demo are synthetic sample data.
          </p>
          <div className="h-64" data-testid="history-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.history} margin={{ left: -24, right: 4, top: 4 }} barCategoryGap="28%">
                <CartesianGrid vertical={false} stroke="rgb(var(--line))" />
                <XAxis dataKey="date" tickFormatter={(s) => s.slice(5)} tick={{ fill: "rgb(var(--subtle))", fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} domain={[0, d.capacity]} tick={{ fill: "rgb(var(--subtle))", fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: "rgb(var(--elev))" }}
                  contentStyle={{ background: "rgb(var(--panel))", border: "1px solid rgb(var(--line2))", borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: "rgb(var(--fg))" }} />
                <Bar dataKey="occupied" stackId="a" fill={OCC} name="Occupied" />
                <Bar dataKey="free" stackId="a" fill="#737373" className="bar-free" name="Free" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="mt-2 overflow-x-auto border-t border-line">
          <table className="w-full text-sm" data-testid="history-table">
            <caption className="sr-only">Daily occupancy values</caption>
            <thead><tr><th className="th">Date</th><th className="th">Occupied</th><th className="th">Free</th></tr></thead>
            <tbody>{d.history.map((h) => (
              <tr key={h.date} className="border-t border-line"><td className="td font-mono text-muted">{h.date}</td>
                <td className="td tabular-nums">{h.occupied}</td><td className="td tabular-nums">{h.free}</td></tr>))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Pallets in warehouse" label="Stored pallets" aside={<span className="text-xs text-subtle">{pallets.data?.length ?? 0} stored</span>}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="pallet-table">
            <thead><tr><th className="th">Location</th><th className="th">Pallet</th><th className="th">Barcode</th><th className="th">Item</th><th className="th text-right">Qty</th><th className="th">Loaded</th></tr></thead>
            <tbody>
              {(pallets.data ?? []).map((p) => (
                <tr key={p.id} className="border-t border-line hover:bg-elev/40">
                  <td className="td"><span className="chip font-mono">{p.location}</span></td>
                  <td className="td font-medium">{p.pallet_number}</td>
                  <td className="td font-mono text-muted">{p.barcode}</td>
                  <td className="td">{p.item_name}</td>
                  <td className="td text-right tabular-nums">{p.quantity}</td>
                  <td className="td whitespace-nowrap text-muted" title={fmt(p.loaded_at)}>{ago(p.loaded_at)}</td>
                </tr>))}
              {pallets.data?.length === 0 && <tr><td colSpan={6} className="td text-muted">The warehouse is empty.</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Recent operations" label="Recent operations">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <tbody>
              {d.recent_operations.map((o) => (
                <tr key={o.id} className="border-t border-line first:border-0 hover:bg-elev/40">
                  <td className="td w-1"><span className={`block h-3.5 w-1 rounded-full ${o.action === "load" ? "bg-accent" : "bg-brand"}`} aria-hidden /></td>
                  <td className="td capitalize">{o.action}</td>
                  <td className="td font-medium">{o.pallet_number}</td>
                  <td className="td"><span className="chip font-mono">{o.location}</span></td>
                  <td className="td hidden text-muted sm:table-cell">by {o.username}</td>
                  <td className="td whitespace-nowrap text-right text-muted" title={fmt(o.created_at)}>{ago(o.created_at)}</td>
                </tr>))}
              {d.recent_operations.length === 0 && <tr><td colSpan={6} className="td text-muted">No operations yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
