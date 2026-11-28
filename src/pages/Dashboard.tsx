import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, type Dashboard as D, type Pallet } from "../api";

const fmt = (s: string) => new Date(s).toLocaleString();

export default function Dashboard() {
  const q = useQuery({ queryKey: ["dashboard"], queryFn: () => api<D>("/api/dashboard/"), refetchInterval: 4000 });
  const pallets = useQuery({ queryKey: ["pallets"], queryFn: () => api<Pallet[]>("/api/pallets/?status=stored"), refetchInterval: 4000 });
  if (q.isLoading) return <p>Loading…</p>;
  if (q.error) return <p role="alert" className="text-red-700">{(q.error as Error).message}</p>;
  const d = q.data!;
  const stat = (label: string, value: string | number, id: string) => (
    <div className="rounded-xl border bg-white p-4"><div className="text-sm text-slate-500">{label}</div>
      <div data-testid={id} className="text-2xl font-semibold">{value}</div></div>
  );
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stat("Occupied", d.occupied, "stat-occupied")}
        {stat("Free", d.free, "stat-free")}
        {stat("Utilisation", `${d.utilization_percent}%`, "stat-util")}
        {stat("Units in stock", d.total_units, "stat-units")}
      </div>

      <section aria-label="Occupancy history" className="rounded-xl border bg-white p-4">
        <h2 className="font-semibold">Occupancy, last 7 days</h2>
        <p className="mb-3 text-xs text-slate-500">
          Each bar is one day (UTC): occupied storage locations at end of day vs. free capacity (24 total).
          Today's bar is live; earlier days in the demo are synthetic sample data.
        </p>
        <div className="h-64" data-testid="history-chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={d.history} margin={{ left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tickFormatter={(s) => s.slice(5)} />
              <YAxis allowDecimals={false} domain={[0, d.capacity]} />
              <Tooltip /><Legend />
              <Bar dataKey="occupied" stackId="a" fill="#b91c1c" name="Occupied" />
              <Bar dataKey="free" stackId="a" fill="#15803d" name="Free" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <table className="mt-3 w-full text-sm" data-testid="history-table">
          <caption className="sr-only">Daily occupancy values</caption>
          <thead><tr className="text-left text-slate-500"><th>Date</th><th>Occupied</th><th>Free</th></tr></thead>
          <tbody>{d.history.map((h) => <tr key={h.date}><td>{h.date}</td><td>{h.occupied}</td><td>{h.free}</td></tr>)}</tbody>
        </table>
      </section>

      <section aria-label="Stored pallets" className="overflow-x-auto rounded-xl border bg-white p-4">
        <h2 className="mb-2 font-semibold">Pallets in warehouse</h2>
        <table className="w-full text-sm" data-testid="pallet-table">
          <thead><tr className="text-left text-slate-500"><th>Location</th><th>Pallet</th><th>Barcode</th><th>Item</th><th>Qty</th><th>Loaded</th></tr></thead>
          <tbody>
            {(pallets.data ?? []).map((p) => (
              <tr key={p.id} className="border-t"><td>{p.location}</td><td>{p.pallet_number}</td><td>{p.barcode}</td>
                <td>{p.item_name}</td><td>{p.quantity}</td><td>{fmt(p.loaded_at)}</td></tr>))}
            {pallets.data?.length === 0 && <tr><td colSpan={6} className="py-2 text-slate-500">The warehouse is empty.</td></tr>}
          </tbody>
        </table>
      </section>

      <section aria-label="Recent operations" className="overflow-x-auto rounded-xl border bg-white p-4">
        <h2 className="mb-2 font-semibold">Recent operations</h2>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-slate-500"><th>When</th><th>Action</th><th>Pallet</th><th>Location</th><th>User</th></tr></thead>
          <tbody>
            {d.recent_operations.map((o) => (
              <tr key={o.id} className="border-t"><td>{fmt(o.created_at)}</td><td className="capitalize">{o.action}</td>
                <td>{o.pallet_number}</td><td>{o.location}</td><td>{o.username}</td></tr>))}
            {d.recent_operations.length === 0 && <tr><td colSpan={5} className="py-2 text-slate-500">No operations yet.</td></tr>}
          </tbody>
        </table>
      </section>
    </div>
  );
}
