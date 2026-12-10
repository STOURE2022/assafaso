import type { ReactNode } from "react";
import { styleBadgeNiveau } from "../../lib/niveauRelance";

export function BadgeNiveau({ niveau, children }: { niveau: 1 | 2 | 3 | 4; children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full px-3 py-1 text-xs font-bold" style={styleBadgeNiveau(niveau)}>
      {children}
    </span>
  );
}
