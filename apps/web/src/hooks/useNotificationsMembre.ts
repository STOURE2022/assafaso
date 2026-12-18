import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";

export interface AnnonceMembre {
  id: number;
  titre: string;
  message: string;
  pieceJointeNomFichier: string | null;
  lu: boolean;
  creeLe: string;
}

const INTERVALLE_MS = 45000;

/** Messages groupés (section 5.3), canal « dans l'app » — boîte de l'adhérent. */
export function useNotificationsMembre(actif: boolean) {
  const [items, setItems] = useState<AnnonceMembre[]>([]);
  const [nonLues, setNonLues] = useState(0);

  const rafraichir = useCallback(() => {
    if (!actif) return;
    api<{ resultats: AnnonceMembre[]; nonLues: number }>("/membre/annonces")
      .then((d) => {
        setItems(d.resultats);
        setNonLues(d.nonLues);
      })
      .catch(() => {});
  }, [actif]);

  useEffect(() => {
    if (!actif) return;
    rafraichir();
    const identifiant = setInterval(rafraichir, INTERVALLE_MS);
    return () => clearInterval(identifiant);
  }, [actif, rafraichir]);

  async function marquerLu(id: number) {
    await api(`/membre/annonces/${id}/lu`, { method: "POST" });
    rafraichir();
  }

  async function toutMarquerLu() {
    await api("/membre/annonces/tout-lu", { method: "POST" });
    rafraichir();
  }

  return { items, nonLues, rafraichir, marquerLu, toutMarquerLu };
}
