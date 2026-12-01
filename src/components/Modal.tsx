import { useEffect, type ReactNode } from "react";
import { IconX } from "./Icons";

export default function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}
        className="max-h-full w-full animate-fade-in overflow-y-auto rounded-t-2xl border border-line2 bg-panel shadow-2xl sm:max-w-lg sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-base font-semibold">{title}</h2>
          <button aria-label="Close" onClick={onClose} className="rounded-md p-1.5 text-muted hover:bg-elev hover:text-fg"><IconX /></button>
        </div>
        <div className="px-5 py-5">{children}</div>
      </div>
    </div>
  );
}

/** Right-aligned action row that sits on the modal's bottom edge. */
export const ModalActions = ({ children }: { children: ReactNode }) => (
  <div className="-mx-5 -mb-5 mt-5 flex justify-end gap-2 border-t border-line bg-bg/40 px-5 py-3.5">{children}</div>
);
