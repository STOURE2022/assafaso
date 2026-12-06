import { useCallback, useEffect, useState } from "react";
import type { Role } from "@asofaso/shared";
import { api } from "../lib/api";

export interface Utilisateur {
  id: number;
  email: string;
  nom: string;
  role: Role;
}

export function useSession() {
  const [utilisateur, setUtilisateur] = useState<Utilisateur | null>(null);
  const [chargement, setChargement] = useState(true);

  const rafraichir = useCallback(async () => {
    try {
      const donnees = await api<{ connecte: boolean; utilisateur?: Utilisateur }>("/moi");
      setUtilisateur(donnees.connecte ? donnees.utilisateur ?? null : null);
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    rafraichir();
  }, [rafraichir]);

  const deconnexion = useCallback(async () => {
    await api("/auth/deconnexion", { method: "POST" });
    setUtilisateur(null);
  }, []);

  return { utilisateur, chargement, rafraichir, deconnexion };
}
