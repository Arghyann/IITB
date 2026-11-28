export interface Notice { kind: "ok" | "err"; text: string }

export default function Toast({ notice, onClose }: { notice: Notice | null; onClose: () => void }) {
  if (!notice) return null;
  const color = notice.kind === "ok" ? "border-green-600 bg-green-50 text-green-900" : "border-red-600 bg-red-50 text-red-900";
  return (
    <div role={notice.kind === "ok" ? "status" : "alert"} data-testid="notice"
      className={`mb-3 flex items-start justify-between gap-3 rounded border-l-4 p-3 text-sm ${color}`}>
      <span>{notice.text}</span>
      <button onClick={onClose} aria-label="Dismiss" className="font-bold">✕</button>
    </div>
  );
}
