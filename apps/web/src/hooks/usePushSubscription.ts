import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";

function convertirClePublique(base64Url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64Url + "=".repeat((4 - (base64Url.length % 4)) % 4)).replaceAll("-", "+").replaceAll("_", "/");
  const brut = atob(base64);
  const tableau = new Uint8Array(new ArrayBuffer(brut.length));
  for (let i = 0; i < brut.length; i++) tableau[i] = brut.charCodeAt(i);
  return tableau;
}

/**
 * Abonnement aux notifications push (RFC 8291/8292) pour un appareil donné.
 * `basePath` distingue l'adhérent (/membre/push-abonnement) de l'équipe
 * (/push-abonnement) — même mécanique, destinataire différent côté serveur
 * (voir apps/api/src/lib/push.ts).
 */
export function usePushSubscription(basePath: string) {
  const [supporte] = useState(() => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window);
  const [abonne, setAbonne] = useState(false);
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    if (!supporte) return;
    navigator.serviceWorker.ready
      .then((enregistrement) => enregistrement.pushManager.getSubscription())
      .then((abonnement) => setAbonne(!!abonnement))
      .catch(() => setAbonne(false));
  }, [supporte]);

  const activer = useCallback(async () => {
    if (!supporte) return false;
    setEnCours(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return false;

      const { clePublique } = await api<{ clePublique: string | null }>("/push-abonnement/cle-publique");
      if (!clePublique) return false;

      const enregistrement = await navigator.serviceWorker.ready;
      const abonnement =
        (await enregistrement.pushManager.getSubscription()) ??
        (await enregistrement.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: convertirClePublique(clePublique),
        }));

      await api(basePath, { method: "POST", body: JSON.stringify(abonnement.toJSON()) });
      setAbonne(true);
      return true;
    } catch {
      return false;
    } finally {
      setEnCours(false);
    }
  }, [supporte, basePath]);

  const desactiver = useCallback(async () => {
    if (!supporte) return;
    setEnCours(true);
    try {
      const enregistrement = await navigator.serviceWorker.ready;
      const abonnement = await enregistrement.pushManager.getSubscription();
      if (abonnement) {
        await api(basePath, { method: "DELETE", body: JSON.stringify({ endpoint: abonnement.endpoint }) });
        await abonnement.unsubscribe();
      }
      setAbonne(false);
    } finally {
      setEnCours(false);
    }
  }, [supporte, basePath]);

  return { supporte, abonne, enCours, activer, desactiver };
}
