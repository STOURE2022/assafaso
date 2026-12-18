import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useNotificationsMembre } from "../hooks/useNotificationsMembre";
import { urlLogo, useLogoSite } from "../hooks/useLogoSite";

function temps(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 60) return minutes <= 1 ? "à l'instant" : `il y a ${minutes} min`;
  const heures = Math.floor(minutes / 60);
  if (heures < 24) return `il y a ${heures} h`;
  const jours = Math.floor(heures / 24);
  return jours === 1 ? "hier" : `il y a ${jours} jours`;
}

/** Page dédiée "Messages" (section 5.3) : toutes les annonces reçues, pas
 * seulement les dernières affichées dans la cloche de notifications. */
export function MessagesAdherent({ onDeconnexion }: { onDeconnexion: () => void }) {
  const navigate = useNavigate();
  const logoCheminR2 = useLogoSite();
  const { items, nonLues, marquerLu, toutMarquerLu } = useNotificationsMembre(true);
  const [filtre, setFiltre] = useState<"tous" | "non_lus">("tous");

  async function deconnexion() {
    await onDeconnexion();
    navigate("/espace-adherent/connexion");
  }

  const visibles = filtre === "non_lus" ? items.filter((n) => !n.lu) : items;

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--color-bg)" }}>
      <header
        className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 flex-wrap shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
        style={{ background: "linear-gradient(135deg, #0B4F40, #12705A)" }}
      >
        <div className="flex items-center gap-3">
          {logoCheminR2 ? (
            <img src={urlLogo(logoCheminR2)} alt="ASOFASO" className="w-9 h-9 rounded-lg object-cover flex-none" />
          ) : (
            <div className="w-9 h-9 rounded-lg bg-white text-[#0B4F40] flex items-center justify-center font-extrabold text-sm flex-none">A</div>
          )}
          <div className="flex flex-col leading-tight">
            <span className="font-extrabold text-white text-[15px] tracking-wide">ASOFASO</span>
            <span className="text-[11px] text-white/70 font-bold uppercase tracking-wider">Adhérent</span>
          </div>
        </div>
        <div className="flex items-center gap-3 ml-auto">
          <button
            onClick={deconnexion}
            className="flex items-center gap-1.5 text-sm font-semibold bg-white/10 hover:bg-white/15 border border-white/20 rounded-lg px-3 py-1.5 cursor-pointer text-white transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
            Déconnecter
          </button>
        </div>
      </header>

      <main className="flex-1 p-6 md:p-8 flex flex-col gap-5 max-w-3xl w-full mx-auto">
        <Link to="/espace-adherent" className="text-sm font-bold text-[var(--color-primary)] no-underline self-start">
          ← Tableau de bord
        </Link>

        <div>
          <h1 className="text-2xl font-extrabold m-0">Messages</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">Toutes les annonces et tous les documents envoyés par l'association.</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setFiltre("tous")}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-bold cursor-pointer ${filtre === "tous" ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]" : "border-[var(--color-border)] bg-transparent"}`}
          >
            Tous ({items.length})
          </button>
          <button
            onClick={() => setFiltre("non_lus")}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-bold cursor-pointer ${filtre === "non_lus" ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]" : "border-[var(--color-border)] bg-transparent"}`}
          >
            Non lus ({nonLues})
          </button>
          {nonLues > 0 && (
            <button onClick={toutMarquerLu} className="text-xs font-bold text-[var(--color-primary)] bg-transparent border-none cursor-pointer ml-1">
              Tout marquer comme lu
            </button>
          )}
        </div>

        <div className="flex flex-col gap-2.5">
          {visibles.map((n) => (
            <div
              key={n.id}
              onClick={() => !n.lu && marquerLu(n.id)}
              className={`bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4 flex gap-3 cursor-pointer transition-opacity ${n.lu ? "opacity-75" : ""}`}
            >
              <span className="flex-none w-2 h-2 rounded-full mt-1.5" style={{ background: n.lu ? "transparent" : "var(--color-primary)" }} />
              <div className="flex-1 min-w-0">
                <div className="flex justify-between gap-2">
                  <span className={`text-sm ${n.lu ? "font-semibold" : "font-extrabold"}`}>{n.titre}</span>
                  <span className="text-xs text-[var(--color-text-muted)] whitespace-nowrap">{temps(n.creeLe)}</span>
                </div>
                <p className="text-sm text-[var(--color-text-muted)] mt-1 whitespace-pre-line">{n.message}</p>
                {n.pieceJointeNomFichier && (
                  <a
                    href={`/api/membre/annonces/${n.id}/piece-jointe`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1.5 mt-2 text-xs font-bold text-[var(--color-primary)] no-underline bg-[var(--color-surface-2)] rounded-lg px-2.5 py-1.5"
                  >
                    ⭳ {n.pieceJointeNomFichier}
                  </a>
                )}
              </div>
            </div>
          ))}
          {visibles.length === 0 && (
            <div className="text-sm text-[var(--color-text-muted)] text-center py-10">
              {filtre === "non_lus" ? "Aucun message non lu." : "Aucun message."}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
