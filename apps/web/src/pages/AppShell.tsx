import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { domainesVisibles, LIBELLES_ROLES } from "@asofaso/shared";
import { NotificationBell } from "../components/NotificationBell";
import { useServiceWorkerUpdate } from "../hooks/useServiceWorkerUpdate";
import { useNavCompteurs, type NavCompteurs } from "../hooks/useNavCompteurs";
import { urlLogo, useLogoSite } from "../hooks/useLogoSite";
import type { Utilisateur } from "../hooks/useSession";

function cheminDomaine(cle: string): string | null {
  if (cle === "tableau_de_bord") return "/";
  if (cle === "parametres") return "/parametres";
  if (cle === "comptes_personnes") return "/comptes";
  if (cle === "paiements") return "/paiements";
  if (cle === "tresorerie") return "/tresorerie";
  if (cle === "relances") return "/relances";
  if (cle === "recus") return "/recus";
  if (cle === "dossiers_deces") return "/dossiers-deces";
  if (cle === "demandes_personnes") return "/demandes-personnes";
  if (cle === "assemblees") return "/assemblees";
  if (cle === "cagnottes") return "/cagnottes";
  if (cle === "messages_groupes") return "/messages-groupes";
  if (cle === "releves_bancaires") return "/releves-bancaires";
  if (cle === "eligibilite_dependants") return "/eligibilite-dependants";
  if (cle === "age_limite_famille") return "/age-limite-famille";
  if (cle === "site_dirigeants") return "/site/dirigeants";
  if (cle === "site_contenu") return "/site/contenu";
  if (cle === "site_contacts") return "/site/contacts-whatsapp";
  if (cle === "site_demandes_adhesion") return "/site/demandes-adhesion";
  return null;
}

export function AppShell({ utilisateur, onDeconnexion }: { utilisateur: Utilisateur; onDeconnexion: () => void }) {
  const navigate = useNavigate();
  const domaines = domainesVisibles(utilisateur.role);
  const { disponible: majDisponible, actualiser } = useServiceWorkerUpdate();
  const compteurs = useNavCompteurs();
  const [menuOuvert, setMenuOuvert] = useState(false);
  const logoCheminR2 = useLogoSite();

  async function deconnexion() {
    await onDeconnexion();
    navigate("/connexion");
  }

  return (
    <div className="min-h-screen flex flex-col">
      {majDisponible && (
        <div className="flex items-center justify-center gap-3 px-4 py-2 bg-[var(--color-success-bg)] border-b border-[var(--color-success)] text-[var(--color-success)] text-[13px] font-semibold flex-wrap">
          <span>Une nouvelle version d'ASOFASO est disponible.</span>
          <button
            onClick={actualiser}
            className="bg-[var(--color-success)] text-white border-none rounded-lg px-3 py-1 text-xs font-bold cursor-pointer"
          >
            Actualiser
          </button>
        </div>
      )}
      <header className="flex items-center justify-between gap-4 px-6 py-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] flex-wrap">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setMenuOuvert((v) => !v)}
            className="md:hidden flex-none w-8 h-8 rounded-lg border border-[var(--color-border)] bg-transparent text-[var(--color-text)] cursor-pointer"
            aria-label="Ouvrir ou fermer la navigation"
          >
            ☰
          </button>
          {logoCheminR2 ? (
            <img src={urlLogo(logoCheminR2)} alt="ASOFASO" className="w-8 h-8 rounded-lg object-cover" />
          ) : (
            <div className="w-8 h-8 rounded-lg bg-[var(--color-primary)] text-white flex items-center justify-center font-extrabold text-sm">A</div>
          )}
          <div className="font-extrabold">ASOFASO</div>
        </div>
        <div className="flex items-center gap-4">
          <NavLink to="/aide" className="text-sm text-[var(--color-text-muted)] no-underline">
            Aide
          </NavLink>
          <NotificationBell />
          <span className="hidden sm:inline text-sm text-[var(--color-text-muted)]">
            {utilisateur.nom} · {LIBELLES_ROLES[utilisateur.role]}
          </span>
          <button onClick={deconnexion} className="text-sm text-[var(--color-text-muted)] bg-transparent border-none cursor-pointer">
            ↩ Se déconnecter
          </button>
        </div>
      </header>

      <div className="flex flex-col md:flex-row flex-1">
        <nav
          onClick={() => setMenuOuvert(false)}
          className={`${menuOuvert ? "flex" : "hidden"} md:flex w-full md:w-60 md:flex-none border-b md:border-b-0 border-r border-[var(--color-border)] bg-[var(--color-surface)] p-3 flex-col gap-0.5`}
        >
          <div className="text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide px-3 py-1.5">
            Navigation — {LIBELLES_ROLES[utilisateur.role]}
          </div>
          {domaines.map((d) => {
            const chemin = cheminDomaine(d.cle);
            const acces = d.acces[utilisateur.role];
            return (
              <div key={d.cle} className="flex items-center justify-between gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold">
                {chemin ? (
                  <NavLink
                    to={chemin}
                    className={({ isActive }) =>
                      `flex-1 ${isActive ? "text-[var(--color-primary)]" : "text-[var(--color-text)]"}`
                    }
                  >
                    {d.libelle}
                  </NavLink>
                ) : (
                  <span className="flex-1 text-[var(--color-text-muted)]">{d.libelle}</span>
                )}
                {!!compteurs[d.cle as keyof NavCompteurs] && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--color-danger)] text-white text-[11px] font-extrabold flex items-center justify-center flex-none">
                    {compteurs[d.cle as keyof NavCompteurs]! > 99 ? "99+" : compteurs[d.cle as keyof NavCompteurs]}
                  </span>
                )}
                {acces === "L" ? (
                  <span className="text-[11px] font-bold text-[var(--color-text-muted)] bg-[var(--color-surface-2)] rounded-full px-2 py-0.5">
                    lecture
                  </span>
                ) : !chemin ? (
                  <span className="text-[11px] text-[var(--color-text-muted)]">bientôt</span>
                ) : null}
              </div>
            );
          })}
        </nav>

        <main className="flex-1 min-w-0 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
