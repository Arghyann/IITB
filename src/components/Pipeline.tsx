import { useEffect, useState } from "react";
import { ago, fmtClock, fmtSecs, opDuration, type Op, type Stage } from "../ops";
import { CheckBadge, FailBadge, IconArrow, Spinner } from "./Icons";

/** Re-render on an interval while `on` is true (for live durations). */
export function useNow(on: boolean, ms = 100) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [on, ms]);
  return on ? now : Date.now();
}

const stageMs = (s: Stage, now: number) => (s.startedAt ? (s.endedAt ?? now) - s.startedAt : 0);

/** Segmented stage bar: each segment grows with the time spent in it, like Cloudflare's build view. */
export function Pipeline({ op }: { op: Op }) {
  const now = useNow(op.status === "running");
  return (
    <ol className="flex gap-1.5" aria-label="Operation stages">
      {op.stages.map((s) => {
        const ms = stageMs(s, now);
        const grow = s.status === "pending" ? 1 : 1 + ms / 450;
        const live = s.status === "running";
        return (
          <li key={s.key} className="min-w-0 basis-0" style={{ flexGrow: grow, transition: "flex-grow .35s ease" }}
            data-stage={s.key} data-status={s.status}>
            <div className={`mb-1.5 truncate text-sm ${s.status === "pending" ? "text-subtle" : "text-fg"} ${live ? "font-medium" : ""}`}>
              {s.label}
            </div>
            <div className={`relative flex h-9 items-center justify-end gap-2 overflow-hidden rounded-md border px-2.5 transition-colors
              ${s.status === "failed" ? "border-err/50 bg-err/10" : live ? "border-accent/60 bg-elev" : s.status === "done" ? "border-line2 bg-elev" : "border-line bg-elev/50"}`}>
              {live && <span className="pointer-events-none absolute inset-0 animate-shimmer bg-gradient-to-r from-transparent via-accent/15 to-transparent" />}
              {s.status !== "pending" && <span className="relative font-mono text-sm tabular-nums text-muted">{fmtSecs(ms)}</span>}
              {s.status === "done" && <CheckBadge />}
              {s.status === "failed" && <FailBadge />}
              {live && <Spinner className="text-accent" />}
            </div>
            <div className={`mt-1.5 truncate font-mono text-xs ${live ? "text-fg" : "text-subtle"}`}>
              {s.startedAt ? fmtClock(s.startedAt) : " "}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export const opTitle = (o: Op) => (o.kind === "load" ? `Load ${o.pallet} into ${o.location}` : `Unload ${o.pallet} from ${o.location}`);
export const Route = ({ o }: { o: Op }) => (
  <span className="chip font-mono">
    {o.kind === "load" ? "A1" : o.location}<IconArrow size={12} className="text-subtle" />{o.kind === "load" ? o.location : "A1"}
  </span>
);

export function StatusDot({ status }: { status: Op["status"] }) {
  if (status === "running") return <span className="h-3.5 w-1 rounded-full bg-accent animate-pulse-ring" aria-hidden />;
  return <span className={`h-2 w-2 rounded-full ${status === "done" ? "bg-ok" : "bg-err"}`} aria-hidden />;
}
export const statusText = { running: "Running", done: "Ready", failed: "Failed" } as const;

/** The "Build #id" card: header, context row, then the stage bar. */
export function OpCard({ op }: { op: Op }) {
  const now = useNow(op.status === "running", 250);
  return (
    <section aria-label="Latest operation" className="card animate-fade-in overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3 pt-4">
        <h2 className="flex min-w-0 items-center gap-2.5 text-xl font-semibold tracking-tight">
          {op.status === "running" ? <Spinner size={20} className="text-muted" /> : op.status === "done" ? <CheckBadge size={20} /> : <FailBadge size={20} />}
          <span className="truncate">{op.kind === "load" ? "Load" : "Unload"} <span className="font-mono">#{op.id}</span></span>
        </h2>
        <span className="font-mono text-sm tabular-nums text-muted">{fmtSecs(opDuration(op, now))}</span>
      </div>
      <div className="mx-5 mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-line px-3.5 py-2.5 text-sm">
        <span className="inline-flex overflow-hidden rounded-md border border-line2 text-xs font-medium">
          <span className="px-2 py-0.5">{op.pallet}</span>
          <span className="border-l border-line2 px-2 py-0.5 font-mono text-muted">{op.location}</span>
        </span>
        <span className="min-w-0 flex-1 truncate">{opTitle(op)}</span>
        <span className="text-muted">by {op.user} · {ago(op.createdAt, now)}</span>
      </div>
      {op.error && <p className="mx-5 mb-4 rounded-lg border border-err/40 bg-err/10 px-3.5 py-2.5 text-sm text-err">{op.error}</p>}
      <div className="border-t border-line bg-bg/40 px-5 pb-4 pt-4"><Pipeline op={op} /></div>
    </section>
  );
}
