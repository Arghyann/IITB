import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api, ApiError, type Cell, type Pallet, type WarehouseMap } from "../api";
import { useAuth } from "../auth";
import Field from "../components/Field";
import Modal from "../components/Modal";
import Toast, { type Notice } from "../components/Toast";

const EMPTY = { pallet_number: "", barcode: "", item_name: "", quantity: "", location: "" };
const fmt = (s: string | null) => (s ? new Date(s).toLocaleString() : "-");

function LoadDialog({ map, initial, onClose, onDone }: {
  map: WarehouseMap; initial: string; onClose: () => void; onDone: (n: Notice) => void;
}) {
  const qc = useQueryClient();
  const [f, setF] = useState({ ...EMPTY, location: initial });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [general, setGeneral] = useState("");
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const m = useMutation({
    mutationFn: () => api<{ pallet: Pallet; map: WarehouseMap }>("/api/warehouse/load/", {
      method: "POST", body: { ...f, quantity: Number(f.quantity) },
    }),
    onSuccess: (r) => {
      qc.setQueryData(["map"], r.map);
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      onDone({ kind: "ok", text: `Pallet ${r.pallet.pallet_number} loaded to ${r.pallet.location}.` });
    },
    onError: (e) => {
      if (e instanceof ApiError) { setErrors(e.errors); setGeneral(e.message); }
      else setGeneral("Unexpected error.");
      qc.invalidateQueries({ queryKey: ["map"] }); // conflict usually means our view is stale
    },
  });

  function submit(e: FormEvent) { e.preventDefault(); setErrors({}); setGeneral(""); m.mutate(); }
  const err = (k: string) => errors[k]?.[0];
  const storage = map.cells.filter((c) => c.type === "storage");

  return (
    <Modal title="Load pallet" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <Field label="Pallet number" value={f.pallet_number} onChange={set("pallet_number")} error={err("pallet_number")} maxLength={40} required />
        <Field label="Barcode" value={f.barcode} onChange={set("barcode")} error={err("barcode")} maxLength={64} required />
        <Field label="Item / product name" value={f.item_name} onChange={set("item_name")} error={err("item_name")} maxLength={120} required />
        <Field label="Quantity" type="number" min={1} step={1} value={f.quantity} onChange={set("quantity")} error={err("quantity")} required />
        <label className="mb-3 block text-sm">
          <span className="mb-1 block font-medium">Destination location</span>
          <select value={f.location} onChange={set("location")} aria-invalid={!!err("location")} required
            className={`w-full rounded border px-3 py-2 ${err("location") ? "border-red-500" : "border-slate-300"}`}>
            <option value="">Select a location…</option>
            {storage.map((c) => (
              <option key={c.location} value={c.location} disabled={c.occupied}>
                {c.location}{c.occupied ? " (occupied)" : ""}
              </option>
            ))}
          </select>
          {err("location") && <span role="alert" className="mt-1 block text-red-700">{err("location")}</span>}
        </label>
        {general && <p role="alert" data-testid="load-error" className="mb-3 text-sm text-red-700">{general}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded border px-4 py-2">Cancel</button>
          <button disabled={m.isPending} className="rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-60">
            {m.isPending ? "Loading…" : "Load"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Detail({ cell, canOperate, onUnload }: { cell: Cell; canOperate: boolean; onUnload: () => void }) {
  if (cell.type === "transfer")
    return <p>A1 is the transfer point where pallets enter and leave the warehouse. It holds no stock.</p>;
  const p = cell.pallet;
  if (!p) return <p>Location {cell.location} is free.</p>;
  return (
    <div data-testid="pallet-detail">
      <h3 className="mb-2 font-semibold">Pallet {p.pallet_number}</h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-slate-500">Location</dt><dd>{cell.location}</dd>
        <dt className="text-slate-500">Barcode</dt><dd>{p.barcode}</dd>
        <dt className="text-slate-500">Item</dt><dd>{p.item_name}</dd>
        <dt className="text-slate-500">Quantity</dt><dd>{p.quantity}</dd>
        <dt className="text-slate-500">Loaded</dt><dd>{fmt(p.loaded_at)}</dd>
        <dt className="text-slate-500">Loaded by</dt><dd>{p.loaded_by ?? "-"}</dd>
      </dl>
      {canOperate && (
        <button onClick={onUnload} className="mt-4 rounded bg-red-700 px-4 py-2 text-white">Unload</button>
      )}
    </div>
  );
}

export default function MapPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canOperate = user?.role === "technician" || user?.role === "admin";
  const q = useQuery({ queryKey: ["map"], queryFn: () => api<WarehouseMap>("/api/warehouse/map/"), refetchInterval: 4000 });
  const [selected, setSelected] = useState<string | null>(null);
  const [loadFor, setLoadFor] = useState<string | null>(null);
  const [confirmUnload, setConfirmUnload] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const unload = useMutation({
    mutationFn: (location: string) => api<{ pallet: Pallet; map: WarehouseMap }>("/api/warehouse/unload/", { method: "POST", body: { location } }),
    onSuccess: (r) => {
      qc.setQueryData(["map"], r.map);
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      setNotice({ kind: "ok", text: `Pallet ${r.pallet.pallet_number} unloaded from ${r.pallet.last_location} and returned to A1.` });
    },
    onError: (e) => {
      setNotice({ kind: "err", text: e.message });
      qc.invalidateQueries({ queryKey: ["map"] });
    },
    onSettled: () => setConfirmUnload(false),
  });

  if (q.isLoading) return <p>Loading…</p>;
  if (q.error && !q.data) return <p role="alert" className="text-red-700">{(q.error as Error).message}</p>;
  const map = q.data!;
  const cell = map.cells.find((c) => c.location === selected) ?? null;

  return (
    <div>
      <Toast notice={notice} onClose={() => setNotice(null)} />
      {q.isError && <p role="alert" className="mb-2 text-sm text-amber-700">Connection problem; showing last known state.</p>}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p data-testid="counts" className="text-sm">
          <strong data-testid="count-occupied">{map.occupied}</strong> occupied · <strong data-testid="count-free">{map.free}</strong> free of {map.capacity}
        </p>
        {canOperate && (
          <button onClick={() => setLoadFor("")} className="rounded bg-slate-900 px-4 py-2 text-white">Load pallet</button>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-[1fr_18rem]">
        <div>
          <div role="grid" aria-label="Warehouse floor" className="grid grid-cols-5 gap-1.5 sm:gap-2">
            {map.cells.map((c) => {
              const style = c.type === "transfer" ? "border-blue-700 bg-blue-100 text-blue-900"
                : c.occupied ? "border-red-700 bg-red-100 text-red-900" : "border-green-700 bg-green-100 text-green-900";
              const state = c.type === "transfer" ? "Transfer" : c.occupied ? "Occupied" : "Free";
              return (
                <button key={c.location} data-testid={`cell-${c.location}`} data-state={state.toLowerCase()}
                  aria-label={`${c.location} ${state}${c.pallet ? ` pallet ${c.pallet.pallet_number}` : ""}`}
                  aria-pressed={selected === c.location}
                  onClick={() => setSelected(c.location)}
                  className={`flex aspect-square min-h-[3.5rem] flex-col items-center justify-center rounded border-2 p-1 text-center ${style} ${selected === c.location ? "ring-4 ring-slate-900/40" : ""}`}>
                  <span className="text-sm font-bold sm:text-base">{c.location}</span>
                  <span className="text-[10px] font-medium sm:text-xs">{state}</span>
                  {c.pallet && <span className="hidden max-w-full truncate text-[10px] sm:block">{c.pallet.pallet_number}</span>}
                </button>
              );
            })}
          </div>
          <ul aria-label="Legend" className="mt-3 flex flex-wrap gap-4 text-sm">
            <li><span className="mr-1 inline-block h-3 w-3 rounded border-2 border-green-700 bg-green-100 align-middle" />Free storage</li>
            <li><span className="mr-1 inline-block h-3 w-3 rounded border-2 border-red-700 bg-red-100 align-middle" />Occupied storage</li>
            <li><span className="mr-1 inline-block h-3 w-3 rounded border-2 border-blue-700 bg-blue-100 align-middle" />A1 transfer point</li>
          </ul>
        </div>

        <aside aria-label="Location details" className="rounded-xl border bg-white p-4">
          {cell ? (
            <>
              <h2 className="mb-2 text-lg font-semibold">{cell.location}</h2>
              <Detail cell={cell} canOperate={canOperate} onUnload={() => setConfirmUnload(true)} />
              {canOperate && cell.type === "storage" && !cell.occupied && (
                <button onClick={() => setLoadFor(cell.location)} className="mt-3 rounded bg-slate-900 px-4 py-2 text-white">
                  Load here
                </button>
              )}
            </>
          ) : <p className="text-sm text-slate-500">Select a location to see its details.</p>}
        </aside>
      </div>

      {loadFor !== null && (
        <LoadDialog map={map} initial={loadFor} onClose={() => setLoadFor(null)}
          onDone={(n) => { setNotice(n); setLoadFor(null); }} />
      )}
      {confirmUnload && cell?.pallet && (
        <Modal title="Confirm unload" onClose={() => setConfirmUnload(false)}>
          <p className="mb-4 text-sm">Unload pallet <strong>{cell.pallet.pallet_number}</strong> from {cell.location}? It will be returned to A1 and removed from stock.</p>
          <div className="flex justify-end gap-2">
            <button onClick={() => setConfirmUnload(false)} className="rounded border px-4 py-2">Cancel</button>
            <button onClick={() => unload.mutate(cell.location)} disabled={unload.isPending}
              className="rounded bg-red-700 px-4 py-2 text-white disabled:opacity-60">Confirm unload</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
