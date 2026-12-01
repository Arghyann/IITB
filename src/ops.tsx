/**
 * Shuttle operations as a staged pipeline (inspired by Cloudflare's build stages).
 *
 * The first stage ("Validating") is the real API request: it succeeds or fails with the server's answer.
 * The API completes a load/unload atomically, so the later stages are a client-side visualisation of the
 * physical movement. Their length scales with the Manhattan distance between A1 and the target cell.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useAuth } from "./auth";

export type OpKind = "load" | "unload";
export type StageStatus = "pending" | "running" | "done" | "failed";
export interface Stage { key: string; label: string; status: StageStatus; startedAt?: number; endedAt?: number }
export interface Op {
  id: string; kind: OpKind; pallet: string; location: string; user: string;
  createdAt: number; endedAt?: number; status: "running" | "done" | "failed"; stages: Stage[]; error?: string;
}
export interface ShuttlePos { at: string; ms: number }

const STAGES: Record<OpKind, [string, string][]> = {
  load: [["validate", "Validating"], ["palletize", "Palletizing"], ["transit", "Transit"], ["store", "Storing"]],
  unload: [["validate", "Validating"], ["dispatch", "Dispatching"], ["retrieve", "Retrieving"], ["return", "Returning"]],
};

const pos = (loc: string) => ({ c: "ABCDE".indexOf(loc[0]), r: Number(loc.slice(1)) - 1 });
export const cellPos = pos;
const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const scale = () => (reduced() ? 0.05 : 1);
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const hex = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, "0")).join("");

interface Ctx {
  ops: Op[]; active: Op | null; shuttle: ShuttlePos;
  begin: (kind: OpKind, pallet: string, location: string, user: string) => string;
  fail: (id: string, error: string) => void;
  complete: (id: string, onDone?: () => void) => Promise<void>;
}
const OpsCtx = createContext<Ctx>(null!);
export const useOps = () => useContext(OpsCtx);

export function OpsProvider({ children }: { children: ReactNode }) {
  const [ops, setOps] = useState<Op[]>([]);
  const [shuttle, setShuttle] = useState<ShuttlePos>({ at: "A1", ms: 0 });
  const meta = useRef(new Map<string, { kind: OpKind; location: string }>());
  const shuttleAt = useRef("A1");
  // Operation history is per signed-in user; start fresh when the account changes.
  const { user } = useAuth();
  useEffect(() => setOps([]), [user?.id]);

  const patch = useCallback((id: string, fn: (o: Op) => Op) => setOps((all) => all.map((o) => (o.id === id ? fn(o) : o))), []);
  const stage = useCallback((id: string, i: number, s: Partial<Stage>) =>
    patch(id, (o) => ({ ...o, stages: o.stages.map((x, j) => (j === i ? { ...x, ...s } : x)) })), [patch]);

  /** Drive along the aisle first, then down the column, like a real shuttle on rails.
   *  Moves are serialised on one lane: a new trip waits for the shuttle to finish heading home. */
  const lane = useRef<Promise<void>>(Promise.resolve());
  const drive = useCallback((to: string) => (lane.current = lane.current.then(() => driveNow(to))), []);
  const driveNow = async (to: string) => {
    const a = pos(shuttleAt.current), b = pos(to);
    const legs = [{ at: `${"ABCDE"[b.c]}${a.r + 1}`, d: Math.abs(b.c - a.c) }, { at: to, d: Math.abs(b.r - a.r) }];
    for (const leg of legs) {
      if (!leg.d) continue;
      const ms = (150 + leg.d * 250) * scale();
      setShuttle({ at: leg.at, ms }); await sleep(ms);
    }
    shuttleAt.current = to;
    await sleep(80 * scale());
  };

  const begin = useCallback((kind: OpKind, pallet: string, location: string, user: string) => {
    const id = hex(); const now = Date.now();
    meta.current.set(id, { kind, location });
    const stages: Stage[] = STAGES[kind].map(([key, label], i) =>
      ({ key, label, status: i === 0 ? "running" : "pending", startedAt: i === 0 ? now : undefined }));
    setOps((all) => [{ id, kind, pallet, location, user, createdAt: now, status: "running" as const, stages }, ...all].slice(0, 25));
    return id;
  }, []);

  const fail = useCallback((id: string, error: string) => {
    const now = Date.now();
    patch(id, (o) => ({
      ...o, status: "failed", error, endedAt: now,
      stages: o.stages.map((s) => (s.status === "running" ? { ...s, status: "failed", endedAt: now } : s)),
    }));
  }, [patch]);

  const complete = useCallback(async (id: string, onDone?: () => void) => {
    const m = meta.current.get(id); if (!m) return;
    stage(id, 0, { status: "done", endedAt: Date.now() });
    const work: Record<string, () => Promise<void>> = {
      palletize: () => sleep(700 * scale()),
      transit: () => drive(m.location),
      store: async () => { await sleep(700 * scale()); },
      dispatch: () => drive(m.location),
      retrieve: () => sleep(700 * scale()),
      return: () => drive("A1"),
    };
    const keys = STAGES[m.kind].map(([k]) => k);
    for (let i = 1; i < keys.length; i++) {
      stage(id, i, { status: "running", startedAt: Date.now() });
      await work[keys[i]]();
      stage(id, i, { status: "done", endedAt: Date.now() });
    }
    // After a load the shuttle drops the pallet and heads home without blocking the next operation.
    if (m.kind === "load") void drive("A1");
    patch(id, (o) => ({ ...o, status: "done", endedAt: Date.now() }));
    onDone?.();
  }, [drive, patch, stage]);

  const active = ops.find((o) => o.status === "running") ?? null;
  const value = useMemo(() => ({ ops, active, shuttle, begin, fail, complete }), [ops, active, shuttle, begin, fail, complete]);
  return <OpsCtx.Provider value={value}>{children}</OpsCtx.Provider>;
}

export const opDuration = (o: Op, now = Date.now()) => (o.endedAt ?? now) - o.createdAt;
export const fmtSecs = (ms: number) => (ms < 10_000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.round(ms / 1000)}s`);
export const fmtClock = (t: number) => {
  const d = new Date(t);
  return `${d.toTimeString().slice(0, 8)}.${String(d.getMilliseconds()).padStart(3, "0")}`;
};
export function ago(t: number | string, now = Date.now()) {
  const s = Math.max(0, Math.round((now - new Date(t).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
