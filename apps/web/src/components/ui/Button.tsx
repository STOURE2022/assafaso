import type { ButtonHTMLAttributes } from "react";

type Variante = "primaire" | "secondaire" | "discret" | "danger";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
}

const STYLES: Record<Variante, string> = {
  primaire: "bg-[var(--color-primary)] text-white border-transparent hover:opacity-90",
  secondaire: "bg-[var(--color-surface)] text-[var(--color-text)] border-[var(--color-border)]",
  discret: "bg-transparent text-[var(--color-primary)] border-transparent",
  danger: "bg-[var(--color-danger)] text-white border-transparent hover:opacity-90",
};

export function Button({ variante = "primaire", className = "", ...props }: Props) {
  return (
    <button
      className={`rounded-lg px-4 py-2.5 text-sm font-bold border cursor-pointer transition-opacity disabled:opacity-50 disabled:cursor-not-allowed ${STYLES[variante]} ${className}`}
      {...props}
    />
  );
}
