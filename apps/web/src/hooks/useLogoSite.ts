import { useEffect, useState } from "react";
import { api } from "../lib/api";

/**
 * Logo partagé par le site public et la plateforme de gestion (géré par
 * admin_web, voir apps/web/src/pages/site/Contenu.tsx). `null` tant qu'aucun
 * logo n'a été envoyé : les écrans retombent alors sur le badge « A » par défaut.
 *
 * Plateforme = SPA sans rendu serveur : le premier chargement ne peut pas
 * éviter un bref appel réseau avant d'afficher le vrai logo. On mémorise la
 * dernière valeur connue (localStorage) pour l'afficher immédiatement dès le
 * rendu suivant, au lieu de montrer le badge « A » par défaut puis basculer
 * sur le logo une fois la réponse arrivée (effet de clignotement constaté).
 */
const CLE_CACHE_LOGO = "asofaso_logo_cache";

export function useLogoSite(): string | null {
  const [logoCheminR2, setLogoCheminR2] = useState<string | null>(() => {
    try {
      return localStorage.getItem(CLE_CACHE_LOGO);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    api<{ logoCheminR2: string | null }>("/site/parametres")
      .then((d) => {
        setLogoCheminR2(d.logoCheminR2);
        try {
          if (d.logoCheminR2) localStorage.setItem(CLE_CACHE_LOGO, d.logoCheminR2);
          else localStorage.removeItem(CLE_CACHE_LOGO);
        } catch {
          // Stockage indisponible (navigation privée, quota…) : pas bloquant, juste pas de cache.
        }
      })
      .catch(() => {});
  }, []);

  return logoCheminR2;
}

export function urlLogo(chemin: string): string {
  return `/api/site/medias/${chemin}`;
}
