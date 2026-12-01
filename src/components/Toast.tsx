import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { CheckBadge, FailBadge, IconX } from "./Icons";

export interface Notice { kind: "ok" | "err"; text: string }

const Ctx = createContext<(n: Notice | null) => void>(() => {});
/** Show a notice (or null to clear). One notice at a time, bottom-right. */
export const useNotice = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<(Notice & { key: number }) | null>(null);
  const show = useCallback((n: Notice | null) => setNotice(n && { ...n, key: Date.now() }), []);

  useEffect(() => {
    if (notice?.kind !== "ok") return;
    const t = setTimeout(() => setNotice(null), 8000);
    return () => clearTimeout(t);
  }, [notice]);

  return (
    <Ctx.Provider value={show}>
      {children}
      {notice && (
        <div key={notice.key} role={notice.kind === "ok" ? "status" : "alert"} data-testid="notice"
          className="fixed inset-x-4 bottom-4 z-[60] flex animate-fade-in items-start gap-3 rounded-xl border border-line2 bg-panel p-3.5 text-sm shadow-2xl shadow-black/30 sm:left-auto sm:w-96">
          {notice.kind === "ok" ? <CheckBadge size={18} /> : <FailBadge size={18} />}
          <span className="flex-1 leading-5">{notice.text}</span>
          <button onClick={() => setNotice(null)} aria-label="Dismiss" className="-m-1 rounded p-1 text-muted hover:bg-elev hover:text-fg">
            <IconX size={14} />
          </button>
        </div>
      )}
    </Ctx.Provider>
  );
}
