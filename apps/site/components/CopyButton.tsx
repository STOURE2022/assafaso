"use client";

import { useState } from "react";
import { Copy } from "lucide-react";

export function CopyButton({ texte, libelle }: { texte: string; libelle: string }) {
  const [copie, setCopie] = useState(false);

  async function copier() {
    try {
      await navigator.clipboard.writeText(texte);
      setCopie(true);
      setTimeout(() => setCopie(false), 2500);
    } catch {
      // Presse-papiers indisponible (navigateur restreint) : l'IBAN reste sélectionnable manuellement.
    }
  }

  return (
    <button
      type="button"
      onClick={copier}
      className="w-full py-3 px-4 rounded-xl bg-white text-brand-deep font-heading font-bold text-sm hover:bg-brand-beige transition inline-flex items-center justify-center gap-2 shadow-subtle"
    >
      <Copy className="w-4 h-4 text-brand-secondary" />
      <span>{copie ? "Copié !" : libelle}</span>
    </button>
  );
}
