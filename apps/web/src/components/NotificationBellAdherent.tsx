import { useState } from "react";
import { Link } from "react-router-dom";
import { useNotificationsMembre } from "../hooks/useNotificationsMembre";

function temps(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 60) return minutes <= 1 ? "à l'instant" : `il y a ${minutes} min`;
  const heures = Math.floor(minutes / 60);
  if (heures < 24) return `il y a ${heures} h`;
  const jours = Math.floor(heures / 24);
  return jours === 1 ? "hier" : `il y a ${jours} jours`;
}

export function NotificationBellAdherent() {
  const { items, nonLues, marquerLu, toutMarquerLu } = useNotificationsMembre(true);
  const [ouvert, setOuvert] = useState(false);

  return (
    <div style={{ position: "relative" }}>
      <button
        onClick={() => setOuvert((o) => !o)}
        aria-label={`Annonces${nonLues > 0 ? ` (${nonLues} non lue${nonLues > 1 ? "s" : ""})` : ""}`}
        className="relative w-9 h-9 rounded-[10px] border border-white/20 bg-white/10 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer transition-colors"
      >
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"></path>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
        </svg>
        {nonLues > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-[3px] rounded-full bg-[var(--color-danger)] text-white text-[10px] font-extrabold flex items-center justify-center">
            {nonLues > 9 ? "9+" : nonLues}
          </span>
        )}
      </button>

      {ouvert && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOuvert(false)} />
          {/* Positionné en `fixed` ancré au coin de l'écran (pas `absolute` au bouton) :
              sur mobile, le bouton n'est pas au bord droit de l'écran, donc un panneau
              large ancré à son propre bord droit débordait hors champ à gauche. */}
          <div className="fixed top-16 right-4 left-4 sm:left-auto sm:w-[340px] bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl shadow-lg overflow-hidden z-20">
            <div className="flex justify-between items-center px-4 py-3 border-b border-[var(--color-border)]">
              <h2 className="m-0 text-sm font-extrabold">Annonces</h2>
              {nonLues > 0 && (
                <button onClick={toutMarquerLu} className="bg-transparent border-none text-[var(--color-primary)] text-xs font-bold cursor-pointer p-1">
                  Tout marquer comme lu
                </button>
              )}
            </div>

            <div className="max-h-[420px] overflow-y-auto">
              {items.length === 0 && <div className="p-6 text-center text-sm text-[var(--color-text-muted)]">Aucune annonce.</div>}
              {items.map((n) => (
                <div
                  key={n.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (!n.lu) marquerLu(n.id);
                  }}
                  onKeyDown={(e) => {
                    if ((e.key === "Enter" || e.key === " ") && !n.lu) marquerLu(n.id);
                  }}
                  className="w-full flex gap-2.5 items-start px-4 py-3 border-b border-[var(--color-border)] bg-transparent text-left cursor-pointer"
                >
                  <span className="flex-none w-2 h-2 rounded-full mt-1.5" style={{ background: n.lu ? "transparent" : "var(--color-primary)" }} />
                  <span className="flex-1 min-w-0">
                    <span className={`block text-[13px] leading-snug ${n.lu ? "text-[var(--color-text-muted)]" : "font-bold"}`}>{n.titre}</span>
                    <span className="block text-xs text-[var(--color-text-muted)] mt-0.5 whitespace-pre-line">{n.message}</span>
                    {n.pieceJointeNomFichier && (
                      <a
                        href={`/api/membre/annonces/${n.id}/piece-jointe`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 mt-1 text-xs font-bold text-[var(--color-primary)] no-underline"
                      >
                        ⭳ {n.pieceJointeNomFichier}
                      </a>
                    )}
                    <span className="block text-[11px] text-[var(--color-text-muted)] mt-0.5">{temps(n.creeLe)}</span>
                  </span>
                </div>
              ))}
            </div>
            <Link
              to="/espace-adherent/messages"
              onClick={() => setOuvert(false)}
              className="block text-center text-xs font-bold text-[var(--color-primary)] no-underline px-4 py-2.5 border-t border-[var(--color-border)]"
            >
              Voir tous les messages →
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
