import type { HTMLAttributes } from "react";

export function Card({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`bg-[var(--color-surface)] border border-[var(--border-weight)] border-[var(--color-border)] rounded-2xl p-6 ${className}`}
      {...props}
    />
  );
}
