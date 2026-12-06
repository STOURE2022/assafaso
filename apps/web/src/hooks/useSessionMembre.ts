import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";

export interface CompteMembre {
  compteNumero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  formule: string;
}

export function useSessionMembre() {
  const [compte, setCompte] = useState<CompteMembre | null>(null);
  const [chargement, setChargement] = useState(true);

  const rafraichir = useCallback(async () => {
    try {
      const donnees = await api<{ connecte: boolean; compte?: CompteMembre }>("/membre/moi");
      setCompte(donnees.connecte ? donnees.compte ?? null : null);
    } catch {
      setCompte(null);
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    rafraichir();
  }, [rafraichir]);

  const deconnexion = useCallback(async () => {
    await api("/membre/deconnexion", { method: "POST" });
    setCompte(null);
  }, []);

  return { compte, chargement, rafraichir, deconnexion };
}
