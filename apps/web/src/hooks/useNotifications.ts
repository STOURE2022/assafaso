import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";

export interface NotificationItem {
  id: number;
  categorie: string;
  titre: string;
  message: string | null;
  lien: string | null;
  lu: boolean;
  creeLe: string;
}

const INTERVALLE_MS = 45000;

/**
 * Centre de notifications (section 4, jalon M8) : interrogation périodique du
 * serveur (30-60 s), jamais de flux permanent. Une notification native du
 * navigateur (Notification API) est affichée pour les éléments nouveaux dont la
 * catégorie a le push activé — seulement si l'autorisation a déjà été accordée
 * depuis l'écran Préférences. Ceci fonctionne uniquement pendant que l'application
 * est ouverte : le push « hors ligne » (onglet fermé) nécessite un service worker,
 * prévu au jalon M9.
 */
export function useNotifications(actif: boolean) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [nonLues, setNonLues] = useState(0);
  const connuesRef = useRef<Set<number> | null>(null);
  const categoriesPushRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!actif) return;
    api<{ resultats: { categorie: string; push: boolean }[] }>("/notifications/preferences")
      .then((d) => {
        categoriesPushRef.current = new Set(d.resultats.filter((p) => p.push).map((p) => p.categorie));
      })
      .catch(() => {});
  }, [actif]);

  const rafraichir = useCallback(() => {
    if (!actif) return;
    api<{ resultats: NotificationItem[]; nonLues: number }>("/notifications")
      .then((d) => {
        if (connuesRef.current) {
          const nouvelles = d.resultats.filter((n) => !n.lu && !connuesRef.current!.has(n.id));
          for (const n of nouvelles) {
            if (categoriesPushRef.current.has(n.categorie) && "Notification" in window && Notification.permission === "granted") {
              try {
                new Notification(n.titre, { body: n.message ?? undefined });
              } catch {
                // Navigateur sans support ou autorisation retirée entre-temps : non bloquant.
              }
            }
          }
        }
        connuesRef.current = new Set(d.resultats.map((n) => n.id));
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
    await api(`/notifications/${id}/lu`, { method: "POST" });
    rafraichir();
  }

  async function toutMarquerLu() {
    await api("/notifications/tout-lu", { method: "POST" });
    rafraichir();
  }

  return { items, nonLues, rafraichir, marquerLu, toutMarquerLu };
}
