import { useState } from "react";
import { useNotificationsMembre, type AnnonceMembre } from "../../hooks/useNotificationsMembre";
import { Carte, EnTeteRetour, GrosLien } from "./EspaceAdherent";
import { Icone } from "./donnees";

function temps(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 60) return minutes <= 1 ? "à l'instant" : `il y a ${minutes} min`;
  const heures = Math.floor(minutes / 60);
  if (heures < 24) return `il y a ${heures} h`;
  const jours = Math.floor(heures / 24);
  if (jours === 1) return "hier";
  if (jours < 30) return `il y a ${jours} jours`;
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

/** Icône selon le sujet du message, devinée sur le titre (paiement, papier, réunion, sinon message du bureau). */
function sujet(n: AnnonceMembre): { icone: string; ton: string } {
  const t = n.titre.toLowerCase();
  if (t.includes("paiement") || t.includes("validé") || t.includes("validée")) return { icone: "coche", ton: "bg-[var(--ea-vert-pale)] text-[var(--ea-vert)]" };
  if (t.includes("document") || t.includes("papier") || t.includes("pièce")) return { icone: "document", ton: "bg-[var(--ea-bleu-pale)] text-[var(--ea-bleu)]" };
  if (t.includes("assemblée") || t.includes("réunion")) return { icone: "calendrier", ton: "bg-[var(--ea-or-pale)] text-[var(--ea-or-encre)]" };
  if (t.includes("refus")) return { icone: "croix", ton: "bg-[var(--ea-rouge-pale)] text-[var(--ea-rouge)]" };
  return { icone: "message", ton: "bg-[var(--ea-or-pale)] text-[var(--ea-or-encre)]" };
}

/**
 * Messages : une ligne par message, icône selon le sujet, point rouge et
 * cadre vert tant que ce n'est pas lu. Toucher une ligne l'ouvre (et la
 * marque lue) ; un message ouvert montre le texte et sa pièce jointe.
 */
export function Messages() {
  const { items, nonLues, marquerLu, toutMarquerLu } = useNotificationsMembre(true);
  const [ouvert, setOuvert] = useState<number | null>(null);

  function ouvrir(n: AnnonceMembre) {
    setOuvert((o) => (o === n.id ? null : n.id));
    if (!n.lu) marquerLu(n.id);
  }

  return (
    <>
      <EnTeteRetour titre="Messages" sousTitre={nonLues > 0 ? `${nonLues} nouveau${nonLues > 1 ? "x" : ""}` : "Tout est lu"} />

      {nonLues > 0 && (
        <button type="button" onClick={toutMarquerLu} className="self-end text-xs font-extrabold text-[var(--ea-vert)] bg-transparent border-none cursor-pointer underline">
          Tout marquer comme lu
        </button>
      )}

      <div className="flex flex-col gap-2">
        {items.map((n) => {
          const s = sujet(n);
          const estOuvert = ouvert === n.id;
          return (
            <div
              key={n.id}
              role="button"
              tabIndex={0}
              onClick={() => ouvrir(n)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  ouvrir(n);
                }
              }}
              className={`rounded-xl border-2 bg-white px-3 py-2.5 cursor-pointer ${n.lu ? "border-[var(--ea-ligne-2)]" : "border-[var(--ea-vert)]"}`}
            >
              <div className="flex items-center gap-3">
                <span className={`w-10 h-10 rounded-full flex items-center justify-center flex-none ${s.ton}`}>
                  <Icone nom={s.icone} className="w-5 h-5" />
                </span>
                <div className="flex-1 min-w-0 leading-tight">
                  <div className="text-[15px] font-extrabold flex items-center gap-1.5">
                    {!n.lu && <span className="w-2.5 h-2.5 rounded-full bg-[var(--ea-rouge)] flex-none" aria-label="Non lu" />}
                    <span className="truncate">{n.titre}</span>
                  </div>
                  <div className="text-xs text-[var(--ea-encre-2)] truncate">
                    {estOuvert ? temps(n.creeLe) : `${n.message.split("\n")[0] ?? ""} · ${temps(n.creeLe)}`}
                  </div>
                </div>
                <Icone nom="chevron" className={`w-5 h-5 text-[var(--ea-vert)] flex-none transition-transform ${estOuvert ? "rotate-90" : ""}`} />
              </div>
              {estOuvert && (
                <div className="mt-3 pt-3 border-t border-[var(--ea-ligne)] flex flex-col gap-3" onClick={(e) => e.stopPropagation()}>
                  <p className="m-0 text-sm whitespace-pre-line">{n.message}</p>
                  {n.pieceJointeNomFichier && (
                    <GrosLien href={`/api/membre/annonces/${n.id}/piece-jointe`} target="_blank" rel="noopener noreferrer" variante="primaire" icone="telecharger">
                      Ouvrir la pièce jointe
                    </GrosLien>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {items.length === 0 && (
          <Carte>
            <p className="m-0 text-sm text-[var(--ea-encre-2)] text-center py-4">Aucun message pour le moment.</p>
          </Carte>
        )}
      </div>
    </>
  );
}
