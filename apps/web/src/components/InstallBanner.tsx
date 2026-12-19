import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "./ui/Button";
import { usePwaInstall } from "../hooks/usePwaInstall";
import { usePushSubscription } from "../hooks/usePushSubscription";

const CLE_REPORT_INSTALL = "asofaso-install-banner-reporte-le";
const CLE_REPORT_PUSH = "asofaso-push-banner-reporte-le";
const JOURS_AVANT_RELANCE = 14;

function reportePrecedemment(cle: string): boolean {
  const valeur = localStorage.getItem(cle);
  if (!valeur) return false;
  const jours = (Date.now() - Number(valeur)) / (1000 * 60 * 60 * 24);
  return jours < JOURS_AVANT_RELANCE;
}

/**
 * Proposition proactive d'installation puis d'activation des notifications
 * push (jalon suivi : utilisateur signale le 2026-12-19 que ces deux options
 * existaient — page /aide/installer-application, bascule "Dans l'app" des
 * préférences — mais n'étaient jamais découvertes spontanément). Affiché sur
 * tout l'espace adhérent/équipe. "Plus tard" masque chaque bandeau 14 jours
 * (localStorage, par appareil), jamais de manière définitive.
 */
export function InstallBanner({ connecte }: { connecte: boolean }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const estAdherent = pathname.startsWith("/espace-adherent");
  const pageInstaller = estAdherent ? "/espace-adherent/installer" : "/aide/installer";
  const { plateforme, peutInstaller, installee, installer } = usePwaInstall();
  const push = usePushSubscription(estAdherent ? "/membre/push-abonnement" : "/push-abonnement");
  const [masqueInstall, setMasqueInstall] = useState(true);
  const [masquePush, setMasquePush] = useState(true);

  useEffect(() => {
    setMasqueInstall(reportePrecedemment(CLE_REPORT_INSTALL));
    setMasquePush(reportePrecedemment(CLE_REPORT_PUSH));
  }, []);

  const proposerInstall = !installee && !masqueInstall && (plateforme === "ios" || peutInstaller);
  const proposerPush =
    !proposerInstall &&
    connecte &&
    !masquePush &&
    push.supporte &&
    !push.abonne &&
    typeof Notification !== "undefined" &&
    Notification.permission !== "denied";

  if (proposerInstall) {
    return (
      <div className="flex items-center justify-between gap-3 flex-wrap px-4 py-2.5 bg-[var(--color-primary)] text-white text-sm">
        <span className="font-semibold">Installez ASOFASO sur votre appareil pour y accéder en un geste.</span>
        <div className="flex items-center gap-2 flex-none">
          {plateforme === "ios" ? (
            <Button variante="secondaire" className="py-1.5" onClick={() => navigate(pageInstaller)}>
              Voir comment faire
            </Button>
          ) : (
            <Button variante="secondaire" className="py-1.5" onClick={installer}>
              Installer
            </Button>
          )}
          <button
            type="button"
            onClick={() => {
              localStorage.setItem(CLE_REPORT_INSTALL, String(Date.now()));
              setMasqueInstall(true);
            }}
            className="bg-transparent border-none text-white/80 hover:text-white text-xs underline cursor-pointer"
          >
            Plus tard
          </button>
        </div>
      </div>
    );
  }

  if (proposerPush) {
    return (
      <div className="flex items-center justify-between gap-3 flex-wrap px-4 py-2.5 bg-[var(--color-primary)] text-white text-sm">
        <span className="font-semibold">Activez les notifications pour être prévenu(e) dès qu'il y a du nouveau.</span>
        <div className="flex items-center gap-2 flex-none">
          <Button variante="secondaire" className="py-1.5" disabled={push.enCours} onClick={push.activer}>
            Activer
          </Button>
          <button
            type="button"
            onClick={() => {
              localStorage.setItem(CLE_REPORT_PUSH, String(Date.now()));
              setMasquePush(true);
            }}
            className="bg-transparent border-none text-white/80 hover:text-white text-xs underline cursor-pointer"
          >
            Plus tard
          </button>
        </div>
      </div>
    );
  }

  return null;
}
