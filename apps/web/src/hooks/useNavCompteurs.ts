import { useEffect, useState } from "react";
import { api } from "../lib/api";

export interface NavCompteurs {
  demandes_personnes: number;
  dossiers_deces: number;
  releves_bancaires: number;
  eligibilite_dependants: number;
  age_limite_famille: number;
  relances: number;
  paiements: number;
  site_demandes_adhesion: number;
}

const INTERVALLE_MS = 60000;

/**
 * Badges numériques dans la navigation (demandes de personnes, dossiers de
 * décès actifs, lignes de relevé à rapprocher, décisions d'éligibilité
 * requises, comptes en retard) : interrogation périodique, pas de flux
 * permanent — même principe que useNotifications.
 */
export function useNavCompteurs(): Partial<NavCompteurs> {
  const [compteurs, setCompteurs] = useState<Partial<NavCompteurs>>({});

  useEffect(() => {
    function rafraichir() {
      api<NavCompteurs>("/nav-compteurs")
        .then(setCompteurs)
        .catch(() => {});
    }
    rafraichir();
    const identifiant = setInterval(rafraichir, INTERVALLE_MS);
    return () => clearInterval(identifiant);
  }, []);

  return compteurs;
}
