import type { InputHTMLAttributes } from "react";

export default function Field({ label, error, ...rest }: { label: string; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="mb-3 block text-sm">
      <span className="mb-1 block font-medium">{label}</span>
      <input {...rest} aria-invalid={!!error}
        className={`w-full rounded border px-3 py-2 ${error ? "border-red-500" : "border-slate-300"}`} />
      {error && <span role="alert" className="mt-1 block text-red-700">{error}</span>}
    </label>
  );
}
