import { useEffect, useState } from "react";

interface EvenementInstallation extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type PlateformeInstallation = "android" | "ios" | "bureau";

function detecterPlateforme(): PlateformeInstallation {
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream) return "ios";
  if (/Android/.test(ua)) return "android";
  return "bureau";
}

function dejaInstallee(): boolean {
  if (window.matchMedia("(display-mode: standalone)").matches) return true;
  return (navigator as unknown as { standalone?: boolean }).standalone === true;
}

/**
 * Capture l'invite d'installation native (Android/Chrome, Bureau Chrome et
 * Edge) — Safari iOS n'émet jamais cet événement : l'installation s'y fait
 * uniquement via « Partager → Sur l'écran d'accueil » (apps/web/src/pages/InstallerApplication.tsx
 * affiche les étapes correspondantes).
 */
export function usePwaInstall() {
  const [evenement, setEvenement] = useState<EvenementInstallation | null>(null);
  const [installee, setInstallee] = useState(dejaInstallee);

  useEffect(() => {
    function surInvite(e: Event) {
      e.preventDefault();
      setEvenement(e as EvenementInstallation);
    }
    function surInstallee() {
      setInstallee(true);
      setEvenement(null);
    }
    window.addEventListener("beforeinstallprompt", surInvite);
    window.addEventListener("appinstalled", surInstallee);
    return () => {
      window.removeEventListener("beforeinstallprompt", surInvite);
      window.removeEventListener("appinstalled", surInstallee);
    };
  }, []);

  async function installer() {
    if (!evenement) return;
    await evenement.prompt();
    const { outcome } = await evenement.userChoice;
    if (outcome === "accepted") setInstallee(true);
    setEvenement(null);
  }

  return {
    plateforme: detecterPlateforme(),
    peutInstaller: !!evenement,
    installee,
    installer,
  };
}
