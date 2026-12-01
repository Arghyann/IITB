import type { ReactNode } from "react";
import { Spinner } from "./Icons";

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Bordered card with a title strip, like Cloudflare's "Active deployment" panel. */
export function Panel({ title, aside, children, className = "", label }: {
  title: ReactNode; aside?: ReactNode; children: ReactNode; className?: string; label?: string;
}) {
  return (
    <section aria-label={label} className={`card overflow-hidden ${className}`}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <h2 className="text-sm font-medium text-muted">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function Metric({ label, children, testId }: { label: string; children: ReactNode; testId?: string }) {
  return (
    <div className="min-w-0">
      <div className="mb-1.5 text-sm text-muted">{label}</div>
      <div data-testid={testId} className="truncate text-xl font-semibold tabular-nums">{children}</div>
    </div>
  );
}

export const Loading = () => (
  <div className="flex items-center gap-2 py-10 text-sm text-muted"><Spinner /> Loading…</div>
);

export const ErrorText = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="rounded-lg border border-err/40 bg-err/10 px-4 py-3 text-sm text-err">{children}</p>
);
