import { useEffect, useRef, useState } from "react";

/**
 * Enregistre le service worker (jalon M9) et détecte quand une nouvelle
 * version est installée mais pas encore active. La mise à jour n'est jamais
 * automatique : `actualiser()` doit être appelé explicitement (bouton du
 * bandeau), pour ne jamais interrompre une saisie en cours.
 */
export function useServiceWorkerUpdate() {
  const [disponible, setDisponible] = useState(false);
  const enAttenteRef = useRef<ServiceWorker | null>(null);

  useEffect(() => {
    // Hors production : désactivé, pour ne jamais faire interférer le cache du
    // service worker avec le rechargement à chaud (HMR) de Vite en développement.
    if (!("serviceWorker" in navigator) || !import.meta.env.PROD) return;

    let rechargeEnCours = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (rechargeEnCours) return;
      rechargeEnCours = true;
      window.location.reload();
    });

    navigator.serviceWorker
      .register("/sw.js")
      .then((enregistrement) => {
        if (enregistrement.waiting && navigator.serviceWorker.controller) {
          enAttenteRef.current = enregistrement.waiting;
          setDisponible(true);
        }
        enregistrement.addEventListener("updatefound", () => {
          const installation = enregistrement.installing;
          if (!installation) return;
          installation.addEventListener("statechange", () => {
            if (installation.state === "installed" && navigator.serviceWorker.controller) {
              enAttenteRef.current = enregistrement.waiting;
              setDisponible(true);
            }
          });
        });
      })
      .catch(() => {
        // Service worker indisponible (navigateur non compatible, contexte non sécurisé en dev) : non bloquant.
      });
  }, []);

  function actualiser() {
    enAttenteRef.current?.postMessage({ type: "SKIP_WAITING" });
  }

  return { disponible, actualiser };
}
