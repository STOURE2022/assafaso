import type { InputHTMLAttributes } from "react";

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  aide?: string;
  erreur?: string;
}

export function Input({ label, aide, erreur, id, name, className = "", ...props }: Props) {
  const inputId = id ?? name;
  return (
    <label className="flex flex-col gap-1.5 text-sm font-semibold" htmlFor={inputId}>
      {label}
      <input
        id={inputId}
        name={name}
        className={`text-base px-3 py-2.5 rounded-lg border bg-[var(--color-surface)] text-[var(--color-text)] outline-none focus:border-[var(--color-primary)] ${
          erreur ? "border-[var(--color-danger)]" : "border-[var(--color-border)]"
        } ${className}`}
        {...props}
      />
      {erreur ? (
        <span className="text-xs font-normal text-[var(--color-danger)]">{erreur}</span>
      ) : aide ? (
        <span className="text-xs font-normal text-[var(--color-text-muted)]">{aide}</span>
      ) : null}
    </label>
  );
}
