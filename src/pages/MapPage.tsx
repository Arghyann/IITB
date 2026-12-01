import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api, ApiError, type Cell, type Pallet, type Shuttle, type WarehouseMap } from "../api";
import { useAuth } from "../auth";
import Field, { SelectField } from "../components/Field";
import { IconBox, IconPlus, Spinner } from "../components/Icons";
import Modal, { ModalActions } from "../components/Modal";
import { ErrorText, Loading, Metric, PageHeader, Panel } from "../components/Page";
import { OpCard, opTitle, Route, StatusDot, statusText, useNow } from "../components/Pipeline";
import { useNotice } from "../components/Toast";
import { ago, cellPos, fmtSecs, opDuration, useOps, type Op } from "../ops";

const EMPTY = { pallet_number: "", barcode: "", item_name: "", quantity: "", location: "" };
const fmt = (s: string | null) => (s ? new Date(s).toLocaleString() : "-");
type MoveResult = { pallet: Pallet; map: WarehouseMap };

function LoadDialog({ map, initial, onClose, onStarted }: {
  map: WarehouseMap; initial: string; onClose: () => void; onStarted: () => void;
}) {
  const qc = useQueryClient();
  const ops = useOps();
  const notice = useNotice();
  const { user } = useAuth();
  const [f, setF] = useState({ ...EMPTY, location: initial });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [general, setGeneral] = useState("");
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const m = useMutation({
    mutationFn: (_opId: string) => api<MoveResult>("/api/warehouse/load/", { method: "POST", body: { ...f, quantity: Number(f.quantity) } }),
    onSuccess: (r, opId) => {
      qc.setQueryData(["map"], r.map);
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      onStarted();
      void ops.complete(opId, () => notice({ kind: "ok", text: `Pallet ${r.pallet.pallet_number} loaded to ${r.pallet.location}.` }));
    },
    onError: (e, opId) => {
      const msg = e instanceof ApiError ? e.message : "Unexpected error.";
      if (e instanceof ApiError) setErrors(e.errors);
      setGeneral(msg);
      ops.fail(opId, msg);
      qc.invalidateQueries({ queryKey: ["map"] }); // a conflict usually means our view is stale
    },
  });

  function submit(e: FormEvent) {
    e.preventDefault(); setErrors({}); setGeneral("");
    m.mutate(ops.begin("load", f.pallet_number.trim() || "—", f.location || "—", user?.username ?? ""));
  }
  const err = (k: string) => errors[k]?.[0];
  const storage = map.cells.filter((c) => c.type === "storage");

  return (
    <Modal title="Load pallet" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <fieldset disabled={m.isPending} className="grid gap-x-4 sm:grid-cols-2">
          <Field label="Pallet number" value={f.pallet_number} onChange={set("pallet_number")} error={err("pallet_number")} maxLength={40} required placeholder="PL-0001" />
          <Field label="Barcode" value={f.barcode} onChange={set("barcode")} error={err("barcode")} maxLength={64} required placeholder="No spaces" />
          <div className="sm:col-span-2">
            <Field label="Item / product name" value={f.item_name} onChange={set("item_name")} error={err("item_name")} maxLength={120} required />
          </div>
          <Field label="Quantity" type="number" min={1} step={1} value={f.quantity} onChange={set("quantity")} error={err("quantity")} required />
          <SelectField label="Destination location" value={f.location} onChange={set("location")} error={err("location")} required>
            <option value="">Select a location…</option>
            {storage.map((c) => (
              <option key={c.location} value={c.location} disabled={c.occupied}>{c.location}{c.occupied ? " (occupied)" : ""}</option>
            ))}
          </SelectField>
        </fieldset>
        {general && <p role="alert" data-testid="load-error" className="rounded-lg border border-err/40 bg-err/10 px-3 py-2 text-sm text-err">{general}</p>}
        <ModalActions>
          <button type="button" onClick={onClose} className="btn">Cancel</button>
          <button disabled={m.isPending} className="btn-primary min-w-[6rem]">
            {m.isPending ? <><Spinner size={14} /> Validating…</> : "Load"}
          </button>
        </ModalActions>
      </form>
    </Modal>
  );
}

function Detail({ cell, canOperate, busy, onUnload, onLoad }: {
  cell: Cell; canOperate: boolean; busy: boolean; onUnload: () => void; onLoad: () => void;
}) {
  if (cell.type === "transfer")
    return <p className="text-sm leading-6 text-muted">A1 is the transfer point where pallets enter and leave the warehouse. It holds no stock, and the shuttle parks here.</p>;
  const p = cell.pallet;
  if (!p) return (
    <div>
      <p className="text-sm text-muted">Location {cell.location} is free.</p>
      {canOperate && <button onClick={onLoad} disabled={busy} className="btn-primary mt-4 w-full">Load here</button>}
    </div>
  );
  const row = (k: string, v: string | number) => (
    <div className="flex justify-between gap-4 border-b border-line py-2 last:border-0"><dt className="text-muted">{k}</dt><dd className="truncate text-right">{v}</dd></div>
  );
  return (
    <div data-testid="pallet-detail">
      <div className="mb-3 flex items-center gap-2"><IconBox size={16} className="text-accent" /><h3 className="font-semibold">Pallet {p.pallet_number}</h3></div>
      <dl className="text-sm">
        {row("Location", cell.location)}
        {row("Barcode", p.barcode)}
        {row("Item", p.item_name)}
        {row("Quantity", p.quantity)}
        {row("Loaded", fmt(p.loaded_at))}
        {row("Loaded by", p.loaded_by ?? "-")}
      </dl>
      {canOperate && <button onClick={onUnload} disabled={busy} className="btn-danger mt-4 w-full">Unload</button>}
    </div>
  );
}

function FloorGrid({ map, selected, onSelect, active }: {
  map: WarehouseMap; selected: string | null; onSelect: (l: string) => void; active: Op | null;
}) {
  const { shuttle } = useOps();
  const { c, r } = cellPos(shuttle.at);
  return (
    <div className="relative">
      <div role="grid" aria-label="Warehouse floor" className="grid grid-cols-5 gap-2">
        {map.cells.map((cell) => {
          const state = cell.type === "transfer" ? "Transfer" : cell.occupied ? "Occupied" : "Free";
          const target = active?.location === cell.location;
          const tone = cell.type === "transfer" ? "border-brand/50 bg-brand/[.07]"
            : cell.occupied ? "border-accent/40 bg-accent/10 hover:border-accent/70" : "border-line bg-panel hover:border-line2 hover:bg-elev/60";
          const dot = cell.type === "transfer" ? "bg-brand" : cell.occupied ? "bg-accent" : "bg-ok";
          return (
            <button key={cell.location} data-testid={`cell-${cell.location}`} data-state={state.toLowerCase()}
              aria-label={`${cell.location} ${state}${cell.pallet ? ` pallet ${cell.pallet.pallet_number}` : ""}`}
              aria-pressed={selected === cell.location} onClick={() => onSelect(cell.location)}
              className={`relative flex aspect-square min-w-0 sm:aspect-[4/3] flex-col justify-between rounded-lg border p-1.5 text-left transition sm:p-2.5 ${tone}
                ${selected === cell.location ? "ring-2 ring-accent ring-offset-2 ring-offset-panel" : ""}`}>
              <span className="flex items-center justify-between gap-1">
                <span className="font-mono text-xs font-semibold sm:text-sm">{cell.location}</span>
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full sm:h-2 sm:w-2 ${dot}`} aria-hidden />
              </span>
              <span className={`truncate text-[10px] sm:text-xs ${cell.type === "transfer" ? "text-brand" : "text-muted"}`}>
                {target ? (active!.kind === "load" ? "Inbound" : "Retrieving") : cell.pallet ? cell.pallet.pallet_number : state}
              </span>
              {target && <span aria-hidden className="pointer-events-none absolute -inset-px animate-pulse-ring rounded-lg border-2 border-dashed border-accent" />}
            </button>
          );
        })}
      </div>
      {/* The shuttle: a glowing bar that drives cell-to-cell along the aisles. */}
      <div aria-hidden className="pointer-events-none absolute left-0 top-0 aspect-square sm:aspect-[4/3]"
        style={{
          width: "calc((100% - 32px) / 5)",
          transform: `translate(calc(${c} * (100% + 8px)), calc(${r} * (100% + 8px)))`,
          transition: `transform ${shuttle.ms}ms cubic-bezier(.45,0,.55,1)`,
        }}>
        <span className="absolute left-1/2 top-1/2 h-1 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand shadow-[0_0_12px_2px_rgb(var(--brand)/.7)] sm:h-1.5 sm:w-9" />
      </div>
    </div>
  );
}

function OpsTable({ ops, shown, onShow }: { ops: Op[]; shown: string | undefined; onShow: (id: string) => void }) {
  const now = useNow(ops.some((o) => o.status === "running"), 500);
  return (
    <Panel title="Operations" label="Operations" aside={<span className="text-xs text-subtle">This session</span>}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <tbody>
            {ops.map((o) => (
              <tr key={o.id} className={`border-t border-line first:border-0 ${o.id === shown ? "bg-elev/60" : "hover:bg-elev/40"}`}>
                <td className="td w-28"><button onClick={() => onShow(o.id)} className="font-mono text-muted hover:text-fg hover:underline">{o.id}</button></td>
                <td className="td max-w-[16rem] truncate">{opTitle(o)}</td>
                <td className="td whitespace-nowrap">
                  <span className="inline-flex items-center gap-2"><StatusDot status={o.status} />{statusText[o.status]}
                    <span className="text-muted">{fmtSecs(opDuration(o, now))}</span></span>
                </td>
                <td className="td hidden sm:table-cell"><Route o={o} /></td>
                <td className="td hidden whitespace-nowrap text-muted md:table-cell">by {o.user}</td>
                <td className="td whitespace-nowrap text-right text-muted">{ago(o.createdAt, now)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export default function MapPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const ops = useOps();
  const notice = useNotice();
  const canOperate = user?.role === "technician" || user?.role === "admin";
  const q = useQuery({ queryKey: ["map"], queryFn: () => api<WarehouseMap>("/api/warehouse/map/"), refetchInterval: 4000 });
  const shuttle = useQuery({ queryKey: ["shuttle"], queryFn: () => api<Shuttle>("/api/shuttle/"), refetchInterval: 4000 });
  const [selected, setSelected] = useState<string | null>(null);
  const [loadFor, setLoadFor] = useState<string | null>(null);
  const [confirmUnload, setConfirmUnload] = useState(false);
  const [shownId, setShownId] = useState<string | null>(null);
  const busy = !!ops.active;

  const unload = useMutation({
    mutationFn: (v: { location: string; opId: string }) => api<MoveResult>("/api/warehouse/unload/", { method: "POST", body: { location: v.location } }),
    onSuccess: (r, v) => {
      qc.setQueryData(["map"], r.map);
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      void ops.complete(v.opId, () =>
        notice({ kind: "ok", text: `Pallet ${r.pallet.pallet_number} unloaded from ${r.pallet.last_location} and returned to A1.` }));
    },
    onError: (e, v) => {
      ops.fail(v.opId, e.message);
      notice({ kind: "err", text: e.message });
      qc.invalidateQueries({ queryKey: ["map"] });
    },
    onSettled: () => setConfirmUnload(false),
  });

  if (q.isLoading) return <Loading />;
  if (q.error && !q.data) return <ErrorText>{(q.error as Error).message}</ErrorText>;
  const map = q.data!;
  const cell = map.cells.find((c) => c.location === selected) ?? null;
  const pct = Math.round((map.occupied / map.capacity) * 100);
  const shown = ops.ops.find((o) => o.id === shownId) ?? ops.ops[0];

  return (
    <div className="space-y-6">
      <PageHeader title="Warehouse" description="Live floor map. Refreshes every 4 seconds."
        actions={canOperate && (
          <button onClick={() => setLoadFor("")} disabled={busy} className="btn-primary">
            <IconPlus size={15} />Load pallet
          </button>
        )} />

      {q.isError && <p role="alert" className="rounded-lg border border-warn/40 bg-warn/10 px-4 py-2.5 text-sm text-warn">Connection problem; showing last known state.</p>}

      <Panel title="Floor capacity" label="Floor capacity"
        aside={<span className="inline-flex items-center gap-1.5 text-xs text-muted"><span className="h-1.5 w-1.5 animate-pulse-ring rounded-full bg-ok" />Live</span>}>
        <div data-testid="counts" className="grid grid-cols-3 gap-x-6 gap-y-5 px-5 py-4 lg:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,2fr)]">
          <Metric label="Occupied" testId="count-occupied">{map.occupied}</Metric>
          <Metric label="Free" testId="count-free">{map.free}</Metric>
          <Metric label="Capacity">{map.capacity}</Metric>
          <div className="col-span-3 min-w-0 lg:col-span-1">
            <div className="mb-1.5 flex justify-between text-sm text-muted"><span>Utilisation</span><span className="tabular-nums text-fg">{pct}%</span></div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-elev" role="progressbar" aria-label="Utilisation" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${pct}%` }} />
            </div>
            {shuttle.data && (
              <div className="mt-3 truncate text-xs text-subtle">
                Shuttle <span className="font-mono text-muted">{shuttle.data.identifier}</span> · <span className="capitalize">{shuttle.data.status}</span> · {shuttle.data.battery_percent}% battery
              </div>
            )}
          </div>
        </div>
      </Panel>

      {shown && <OpCard key={shown.id} op={shown} />}

      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_19rem]">
        <Panel title="Floor 1" aside={
          <ul aria-label="Legend" className="flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-muted">
            <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-ok" />Free</li>
            <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-accent" />Occupied</li>
            <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand" />A1 transfer</li>
          </ul>}>
          <div className="p-4 sm:p-5">
            <FloorGrid map={map} selected={selected} onSelect={setSelected} active={ops.active} />
          </div>
        </Panel>

        <aside aria-label="Location details" className="card overflow-hidden md:sticky md:top-0">
          <div className="border-b border-line px-5 py-3 text-sm font-medium text-muted">Location details</div>
          <div className="p-5">
            {cell ? (
              <>
                <h2 className="mb-3 font-mono text-2xl font-semibold">{cell.location}</h2>
                <Detail cell={cell} canOperate={canOperate} busy={busy}
                  onUnload={() => setConfirmUnload(true)} onLoad={() => setLoadFor(cell.location)} />
              </>
            ) : <p className="text-sm text-muted">Select a location to see its details.</p>}
          </div>
        </aside>
      </div>

      {ops.ops.length > 0 && <OpsTable ops={ops.ops} shown={shown?.id} onShow={setShownId} />}

      {loadFor !== null && (
        <LoadDialog map={map} initial={loadFor} onClose={() => setLoadFor(null)}
          onStarted={() => { setLoadFor(null); setShownId(null); }} />
      )}
      {confirmUnload && cell?.pallet && (
        <Modal title="Confirm unload" onClose={() => setConfirmUnload(false)}>
          <p className="text-sm leading-6 text-muted">
            Unload pallet <strong className="text-fg">{cell.pallet.pallet_number}</strong> from <span className="font-mono text-fg">{cell.location}</span>?
            The shuttle returns it to A1 and it is removed from stock.
          </p>
          <ModalActions>
            <button onClick={() => setConfirmUnload(false)} className="btn">Cancel</button>
            <button disabled={unload.isPending} className="btn-danger-solid"
              onClick={() => {
                setShownId(null);
                unload.mutate({ location: cell.location, opId: ops.begin("unload", cell.pallet!.pallet_number, cell.location, user?.username ?? "") });
              }}>
              {unload.isPending && <Spinner size={14} />}Confirm unload
            </button>
          </ModalActions>
        </Modal>
      )}
    </div>
  );
}
