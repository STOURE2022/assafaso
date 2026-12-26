import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { urlLogo, useLogoSite } from "../../hooks/useLogoSite";
import { useNotificationsMembre } from "../../hooks/useNotificationsMembre";
import { FournisseurAdherent, Icone, prenomAffiche, useAdherent } from "./donnees";
import "../../styles/adherent.css";

/**
 * Coquille de l'espace adhérent : en-tête (logo, « Bonjour Prénom », cloche)
 * et barre du bas à quatre onglets (Accueil, Payer, Paiements, Moi). Les
 * écrans s'affichent au milieu via <Outlet>. Les écrans « secondaires »
 * (Payer, Ma famille, Papiers, Messages…) remplacent l'en-tête par un bouton
 * Retour et leur propre titre, voir `EnTeteRetour`.
 */
export function EspaceAdherent({ onDeconnexion }: { onDeconnexion: () => Promise<void> | void }) {
  return (
    <FournisseurAdherent onDeconnexion={onDeconnexion}>
      <Coquille />
    </FournisseurAdherent>
  );
}

const ONGLETS = [
  { chemin: "/espace-adherent", libelle: "Accueil", icone: "maison", exact: true },
  { chemin: "/espace-adherent/payer", libelle: "Payer", icone: "carte", exact: false },
  { chemin: "/espace-adherent/paiements", libelle: "Paiements", icone: "calendrier", exact: false },
  { chemin: "/espace-adherent/moi", libelle: "Moi", icone: "personne", exact: false },
];

function Coquille() {
  const { donnees, erreur } = useAdherent();
  const location = useLocation();
  const logoCheminR2 = useLogoSite();
  const { nonLues } = useNotificationsMembre(true);
  const accueil = location.pathname === "/espace-adherent" || location.pathname === "/espace-adherent/";

  return (
    <div className="ea min-h-screen flex flex-col">
      {accueil && (
        <header className="flex items-center gap-3 px-4 pt-4 pb-1 max-w-xl w-full mx-auto">
          {logoCheminR2 ? (
            <img src={urlLogo(logoCheminR2)} alt="ASOFASO" className="w-11 h-11 rounded-xl object-cover flex-none" />
          ) : (
            <div className="w-11 h-11 rounded-xl bg-[var(--ea-vert)] text-white flex items-center justify-center font-extrabold text-lg flex-none">A</div>
          )}
          <div className="flex-1 min-w-0 leading-tight">
            <h1 className="m-0 text-lg font-extrabold truncate">{donnees ? `Bonjour ${prenomAffiche(donnees)}` : "Bonjour"}</h1>
            {donnees && (
              <div className="text-xs font-semibold text-[var(--ea-encre-2)]">
                Compte n° {donnees.compte.numero} · {donnees.compte.formule}
              </div>
            )}
          </div>
          <Link
            to="/espace-adherent/messages"
            aria-label={nonLues > 0 ? `Messages (${nonLues} non lu${nonLues > 1 ? "s" : ""})` : "Messages"}
            className={`relative w-11 h-11 rounded-full bg-white border-2 border-[var(--ea-ligne)] flex items-center justify-center no-underline text-[var(--ea-encre)] flex-none ${nonLues > 0 ? "ea-cloche-alerte" : ""}`}
          >
            <Icone nom="cloche" className="w-5 h-5" />
            {nonLues > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[var(--ea-rouge)] text-white text-[11px] font-extrabold flex items-center justify-center border-2 border-[var(--ea-fond)]">
                {nonLues > 9 ? "9+" : nonLues}
              </span>
            )}
          </Link>
        </header>
      )}

      <main className="flex-1 w-full max-w-xl mx-auto px-4 pt-3 pb-28 flex flex-col gap-4">
        {erreur && !donnees && <div className="text-sm font-semibold text-[var(--ea-rouge)] bg-[var(--ea-rouge-pale)] rounded-xl p-4">{erreur}</div>}
        {!erreur && !donnees && <div className="text-sm text-[var(--ea-encre-2)] p-4 text-center">Chargement…</div>}
        {donnees && <Outlet />}
      </main>

      <nav className="ea-nav fixed bottom-0 left-0 right-0 bg-white/97 border-t border-[var(--ea-ligne)] shadow-[0_-8px_20px_-14px_rgba(22,36,29,0.45)] z-30" aria-label="Navigation de l'espace adhérent">
        <div className="max-w-xl mx-auto grid grid-cols-4 pt-2 px-1">
          {ONGLETS.map((o) => (
            <NavLink
              key={o.chemin}
              to={o.chemin}
              end={o.exact}
              className={({ isActive }) =>
                `relative flex flex-col items-center gap-0.5 py-1 text-[11px] font-bold no-underline ${isActive ? "text-[var(--ea-vert)]" : "text-[var(--ea-encre-3)]"}`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute -top-2 w-8 h-[3px] rounded-full bg-[var(--ea-vert)]" aria-hidden="true" />}
                  <Icone nom={o.icone} className="w-6 h-6" />
                  {o.libelle}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}

/** En-tête des écrans secondaires : bouton Retour rond + titre + sous-titre. */
export function EnTeteRetour({
  titre,
  sousTitre,
  retourVers = "/espace-adherent",
  onRetour,
}: {
  titre: string;
  sousTitre?: string;
  retourVers?: string;
  onRetour?: () => void;
}) {
  const classes = "w-11 h-11 rounded-full bg-white border-2 border-[var(--ea-ligne)] flex items-center justify-center no-underline text-[var(--ea-encre)] flex-none cursor-pointer";
  return (
    <div className="flex items-center gap-3">
      {onRetour ? (
        <button type="button" onClick={onRetour} aria-label="Retour" className={classes}>
          <Icone nom="retour" className="w-6 h-6" />
        </button>
      ) : (
        <Link to={retourVers} aria-label="Retour" className={classes}>
          <Icone nom="retour" className="w-6 h-6" />
        </Link>
      )}
      <div className="flex-1 min-w-0 leading-tight">
        <h1 className="m-0 text-lg font-extrabold">{titre}</h1>
        {sousTitre && <div className="text-xs font-semibold text-[var(--ea-encre-2)]">{sousTitre}</div>}
      </div>
    </div>
  );
}

/** Titre de section avec le petit trait vert-or de la maquette. */
export function TitreSection({ children, detail }: { children: React.ReactNode; detail?: string }) {
  return (
    <div className="relative flex items-baseline justify-between gap-3 pb-2 mt-1 -mb-1">
      <h2 className="m-0 text-base font-extrabold">{children}</h2>
      {detail && <span className="text-xs text-[var(--ea-encre-3)]">{detail}</span>}
      <span className="absolute left-0 bottom-0 w-9 h-[3px] rounded-full bg-gradient-to-r from-[var(--ea-vert)] to-[var(--ea-or)]" aria-hidden="true" />
    </div>
  );
}

/** Carte blanche à bord vert pâle, base de tous les blocs. */
export function Carte({ children, className = "", variante = "normale" }: { children: React.ReactNode; className?: string; variante?: "normale" | "or" | "rouge" }) {
  const bord = variante === "or" ? "border-[var(--ea-or)] bg-[var(--ea-or-pale)]" : variante === "rouge" ? "border-[#E8B4AE] bg-[var(--ea-rouge-pale)]" : "border-[#B4C2B1] bg-white";
  return <div className={`relative rounded-2xl border-2 p-4 flex flex-col gap-3 shadow-[0_14px_28px_-14px_rgba(22,36,29,0.6)] ${bord} ${className}`}>{children}</div>;
}

/** Grand bouton (48 px minimum) avec icône, dans les trois tons de la maquette. */
export function GrosBouton({
  children,
  icone,
  variante = "primaire",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { icone?: string; variante?: "primaire" | "secondaire" | "or" | "tel" | "blanc" }) {
  const styles: Record<string, string> = {
    primaire: "bg-[var(--ea-vert)] text-white border-[var(--ea-vert)]",
    secondaire: "bg-white text-[var(--ea-encre)] border-[var(--ea-ligne)]",
    or: "bg-[var(--ea-or)] text-[#3F2E07] border-[var(--ea-or)]",
    tel: "bg-[var(--ea-vert-pale)] text-[var(--ea-vert)] border-[var(--ea-vert)]",
    blanc: "bg-white text-[var(--ea-vert-fonce)] border-white",
  };
  return (
    <button
      className={`min-h-12 rounded-xl border-2 px-4 flex items-center justify-center gap-2 text-[15px] font-extrabold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${styles[variante]} ${className}`}
      {...props}
    >
      {icone && <Icone nom={icone} className="w-5 h-5" />}
      {children}
    </button>
  );
}

/** Même chose en lien (href ou route). */
export function GrosLien({
  children,
  icone,
  variante = "primaire",
  className = "",
  to,
  href,
  ...props
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { icone?: string; variante?: "primaire" | "secondaire" | "or" | "tel" | "blanc"; to?: string; href?: string }) {
  const styles: Record<string, string> = {
    primaire: "bg-[var(--ea-vert)] text-white border-[var(--ea-vert)]",
    secondaire: "bg-white text-[var(--ea-encre)] border-[var(--ea-ligne)]",
    or: "bg-[var(--ea-or)] text-[#3F2E07] border-[var(--ea-or)]",
    tel: "bg-[var(--ea-vert-pale)] text-[var(--ea-vert)] border-[var(--ea-vert)]",
    blanc: "bg-white text-[var(--ea-vert-fonce)] border-white",
  };
  const classes = `min-h-12 rounded-xl border-2 px-4 flex items-center justify-center gap-2 text-[15px] font-extrabold no-underline ${styles[variante]} ${className}`;
  if (to) {
    return (
      <Link to={to} className={classes}>
        {icone && <Icone nom={icone} className="w-5 h-5" />}
        {children}
      </Link>
    );
  }
  return (
    <a href={href} className={classes} {...props}>
      {icone && <Icone nom={icone} className="w-5 h-5" />}
      {children}
    </a>
  );
}

/** Pastille d'état : vert (ok), or (attente), rouge (refus/retard). */
export function Pastille({ ton, icone, children }: { ton: "ok" | "att" | "ko" | "neutre"; icone?: string; children: React.ReactNode }) {
  const styles = {
    ok: "bg-[var(--ea-vert-pale)] text-[var(--ea-vert)]",
    att: "bg-[var(--ea-or-pale)] text-[var(--ea-or-encre)]",
    ko: "bg-[var(--ea-rouge-pale)] text-[var(--ea-rouge)]",
    neutre: "bg-[#f1f1ef] text-[var(--ea-encre-2)]",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold whitespace-nowrap ${styles[ton]}`}>
      {icone && <Icone nom={icone} className="w-3.5 h-3.5" />}
      {children}
    </span>
  );
}
