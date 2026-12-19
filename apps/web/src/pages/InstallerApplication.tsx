import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { usePwaInstall, type PlateformeInstallation } from "../hooks/usePwaInstall";

const ONGLETS: { id: PlateformeInstallation; libelle: string }[] = [
  { id: "android", libelle: "Android / Chrome" },
  { id: "ios", libelle: "iPhone et iPad" },
  { id: "bureau", libelle: "Ordinateur" },
];

export function InstallerApplication({ retourVers = "/aide", retourLibelle = "Aide et prise en main" }: { retourVers?: string; retourLibelle?: string }) {
  const navigate = useNavigate();
  const { plateforme, peutInstaller, installee, installer } = usePwaInstall();
  const [onglet, setOnglet] = useState<PlateformeInstallation>(plateforme);

  return (
    <div className="max-w-2xl flex flex-col gap-5">
      <button onClick={() => navigate(retourVers)} className="text-sm font-semibold self-start bg-transparent border-none cursor-pointer text-[var(--color-primary)]">
        ← {retourLibelle}
      </button>

      <div>
        <h1 className="text-2xl font-extrabold m-0">Installer ASOFASO</h1>
        <p className="text-sm text-[var(--color-text-muted)] mt-1.5 max-w-lg">
          Ajoutez l'application à votre écran d'accueil ou à votre bureau pour y accéder en un geste, comme une
          application native. La marche à suivre dépend de votre appareil.
        </p>
      </div>

      {installee && (
        <div className="bg-[var(--color-success-bg)] border border-[var(--color-success)] text-[var(--color-success)] rounded-xl px-4 py-3.5 text-sm font-semibold">
          ✓ ASOFASO est déjà installée sur cet appareil.
        </div>
      )}

      <div className="flex gap-1.5 border-b border-[var(--color-border)]">
        {ONGLETS.map((o) => (
          <button
            key={o.id}
            onClick={() => setOnglet(o.id)}
            className="bg-transparent border-none px-1 pb-2.5 -mb-px text-sm font-bold cursor-pointer"
            style={{
              color: onglet === o.id ? "var(--color-primary)" : "var(--color-text-muted)",
              borderBottom: `2px solid ${onglet === o.id ? "var(--color-primary)" : "transparent"}`,
            }}
          >
            {o.libelle}
          </button>
        ))}
      </div>

      {onglet === "android" && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5.5 flex flex-col gap-3.5">
          <p className="text-sm text-[var(--color-text-muted)] m-0">
            {peutInstaller
              ? "Chrome propose d'installer l'application directement."
              : "Si le bouton ci-dessous ne fonctionne pas, ouvrez le menu ⋮ du navigateur puis « Installer l'application »."}
          </p>
          <Button onClick={installer} disabled={!peutInstaller || installee}>
            {installee ? "Application installée" : "Installer l'application"}
          </Button>
        </div>
      )}

      {onglet === "ios" && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5.5 flex flex-col gap-4">
          <p className="text-sm text-[var(--color-text-muted)] m-0">
            Safari n'affiche pas de bouton d'installation automatique sur iPhone et iPad : trois gestes suffisent.
          </p>
          <ol className="flex flex-col gap-3 m-0 p-0 list-none">
            <li className="flex gap-3.5 items-start">
              <span className="flex-none w-7 h-7 rounded-full bg-[var(--color-surface-2)] flex items-center justify-center font-extrabold text-[13px]">1</span>
              <div>
                <div className="font-bold text-sm">Touchez le bouton Partager</div>
                <div className="text-xs text-[var(--color-text-muted)] mt-0.5">Dans la barre d'outils de Safari.</div>
              </div>
            </li>
            <li className="flex gap-3.5 items-start">
              <span className="flex-none w-7 h-7 rounded-full bg-[var(--color-surface-2)] flex items-center justify-center font-extrabold text-[13px]">2</span>
              <div>
                <div className="font-bold text-sm">Faites défiler et choisissez « Sur l'écran d'accueil »</div>
                <div className="text-xs text-[var(--color-text-muted)] mt-0.5">Dans la liste des actions de partage.</div>
              </div>
            </li>
            <li className="flex gap-3.5 items-start">
              <span className="flex-none w-7 h-7 rounded-full bg-[var(--color-surface-2)] flex items-center justify-center font-extrabold text-[13px]">3</span>
              <div>
                <div className="font-bold text-sm">Confirmez avec « Ajouter »</div>
                <div className="text-xs text-[var(--color-text-muted)] mt-0.5">L'icône ASOFASO apparaît sur l'écran d'accueil.</div>
              </div>
            </li>
          </ol>
        </div>
      )}

      {onglet === "bureau" && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5.5 flex flex-col gap-3.5">
          <p className="text-sm text-[var(--color-text-muted)] m-0">
            {peutInstaller
              ? "Une icône d'installation est disponible dans la barre d'adresse de Chrome ou Edge."
              : "Si votre navigateur ne propose pas d'icône d'installation, cherchez « Installer ASOFASO » dans son menu."}
          </p>
          <Button onClick={installer} disabled={!peutInstaller || installee}>
            {installee ? "Application installée" : "Installer l'application"}
          </Button>
        </div>
      )}
    </div>
  );
}
