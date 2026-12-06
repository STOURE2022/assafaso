import type { ReactNode } from "react";

type Statut = "succes" | "attention" | "danger" | "neutre";

const STYLES: Record<Statut, string> = {
  succes: "bg-[var(--color-success-bg)] text-[var(--color-success)]",
  attention: "bg-[var(--color-warning-bg)] text-[var(--color-warning)]",
  danger: "bg-[var(--color-danger-bg)] text-[var(--color-danger)]",
  neutre: "bg-[var(--color-neutral-bg)] text-[var(--color-neutral)]",
};

export function Badge({ statut, children }: { statut: Statut; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${STYLES[statut]}`}>{children}</span>;
}
