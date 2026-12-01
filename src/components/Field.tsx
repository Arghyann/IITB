import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

export default function Field({ label, error, hint, ...rest }: { label: string; error?: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="mb-4 block">
      <span className="label">{label}</span>
      <input {...rest} aria-invalid={!!error} className={`input ${error ? "border-err focus:border-err focus:ring-err/30" : ""}`} />
      {error ? <span role="alert" className="mt-1.5 block text-sm text-err">{error}</span>
        : hint && <span className="mt-1.5 block text-xs text-subtle">{hint}</span>}
    </label>
  );
}

export function SelectField({ label, error, children, ...rest }: { label: string; error?: string; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className="mb-4 block">
      <span className="label">{label}</span>
      <select {...rest} aria-invalid={!!error} className={`input ${error ? "border-err" : ""}`}>{children}</select>
      {error && <span role="alert" className="mt-1.5 block text-sm text-err">{error}</span>}
    </label>
  );
}
