import { useEffect, useState } from "react";
import { api } from "../lib/api";

/**
 * Logo partagé par le site public et la plateforme de gestion (géré par
 * admin_web, voir apps/web/src/pages/site/Contenu.tsx). `null` tant qu'aucun
 * logo n'a été envoyé : les écrans retombent alors sur le badge « A » par défaut.
 */
export function useLogoSite(): string | null {
  const [logoCheminR2, setLogoCheminR2] = useState<string | null>(null);

  useEffect(() => {
    api<{ logoCheminR2: string | null }>("/site/parametres")
      .then((d) => setLogoCheminR2(d.logoCheminR2))
      .catch(() => {});
  }, []);

  return logoCheminR2;
}

export function urlLogo(chemin: string): string {
  return `/api/site/medias/${chemin}`;
}
