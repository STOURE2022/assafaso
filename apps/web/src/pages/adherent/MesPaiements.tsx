import { useMemo, useState } from "react";
import { Carte, EnTeteRetour, Pastille, TitreSection } from "./EspaceAdherent";
import { construireGrille, euros, Icone, LIBELLES_MODE, LIBELLES_TYPE, libelleMois, useAdherent, type EtatMois } from "./donnees";

const STYLE_CASE: Record<EtatMois, { carte: string; rond: string; mot: string }> = {
  ok: { carte: "border-[#B9CFC0] bg-[var(--ea-vert-pale)]", rond: "bg-[var(--ea-vert)] text-white", mot: "" },
  att: { carte: "border-[var(--ea-or)] bg-[var(--ea-or-pale)]", rond: "bg-[var(--ea-or)] text-[#3F2E07]", mot: "en attente" },
  ko: { carte: "border-[#E8B4AE] bg-[var(--ea-rouge-pale)]", rond: "bg-[var(--ea-rouge)] text-white", mot: "à payer" },
  fut: { carte: "border-[var(--ea-ligne-2)] bg-white opacity-60", rond: "bg-[#D5DBD3] text-white", mot: "pas encore" },
  hors: { carte: "border-[var(--ea-ligne-2)] bg-white opacity-40", rond: "bg-[#D5DBD3] text-white", mot: "—" },
};

/**
 * Mes paiements : l'année avec deux grosses flèches, douze cases « icône +
 * couleur + mot », puis les reçus (reçu de l'année en premier, un reçu par
 * paiement) et les déclarations en attente ou refusées.
 */
const PAGE_RECUS = 6;

export function MesPaiements() {
  const { donnees } = useAdherent();
  const anneeCourante = new Date().getFullYear();
  const [annee, setAnnee] = useState(anneeCourante);
  const [nombreAffiche, setNombreAffiche] = useState(PAGE_RECUS);
  const grille = useMemo(() => (donnees ? construireGrille(donnees, annee) : []), [donnees, annee]);
  if (!donnees) return null;

  const anneeMin = Number(donnees.compte.debutCotisation.slice(0, 4));
  const anneeMax = anneeCourante + 3;

  const paiements = [...donnees.paiements]
    .filter((p) => p.statut !== "annule")
    .sort((a, b) => (b.moisConcerne ?? "").localeCompare(a.moisConcerne ?? "") || b.id - a.id);

  return (
    <>
      <EnTeteRetour titre="Mes paiements" sousTitre={`${euros(donnees.detail.tarif)} par mois · ${donnees.compte.formule}`} />

      <div className="flex items-center justify-between rounded-xl border-2 border-[var(--ea-ligne-2)] bg-white px-2 py-1.5">
        <button
          type="button"
          aria-label="Année précédente"
          onClick={() => setAnnee((a) => Math.max(anneeMin, a - 1))}
          disabled={annee <= anneeMin}
          className="w-11 h-11 rounded-full bg-[var(--ea-vert-pale)] text-[var(--ea-vert)] text-2xl font-extrabold border-none cursor-pointer disabled:opacity-30"
        >
          ‹
        </button>
        <span className="text-xl font-extrabold">{annee}</span>
        <button
          type="button"
          aria-label="Année suivante"
          onClick={() => setAnnee((a) => Math.min(anneeMax, a + 1))}
          disabled={annee >= anneeMax}
          className="w-11 h-11 rounded-full bg-[var(--ea-vert-pale)] text-[var(--ea-vert)] text-2xl font-extrabold border-none cursor-pointer disabled:opacity-30"
        >
          ›
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {grille.map((c) => {
          const s = STYLE_CASE[c.etat];
          return (
            <div key={c.mois} className={`flex flex-col items-center gap-1 rounded-xl border-2 px-1 py-2.5 text-center ${s.carte}`}>
              <span className={`w-7 h-7 rounded-full flex items-center justify-center ${s.rond}`} aria-hidden="true">
                {c.etat === "ok" && <Icone nom="coche" className="w-4 h-4" />}
                {c.etat === "att" && <Icone nom="horloge" className="w-4 h-4" />}
                {c.etat === "ko" && <Icone nom="alerte" className="w-4 h-4" />}
              </span>
              <span className="text-sm font-extrabold">{c.libelle}</span>
              <span className="text-xs text-[var(--ea-encre-2)] tabular-nums">{c.etat === "ok" && c.montant !== null ? euros(c.montant) : s.mot}</span>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-[var(--ea-encre-2)]">
        <span className="flex items-center gap-1.5"><i className="w-3 h-3 rounded-full bg-[var(--ea-vert)] inline-block" />Payé</span>
        <span className="flex items-center gap-1.5"><i className="w-3 h-3 rounded-full bg-[var(--ea-or)] inline-block" />En attente</span>
        <span className="flex items-center gap-1.5"><i className="w-3 h-3 rounded-full bg-[var(--ea-rouge)] inline-block" />À payer</span>
        <span className="flex items-center gap-1.5"><i className="w-3 h-3 rounded-full bg-[#D5DBD3] inline-block" />Pas encore</span>
      </div>

      <TitreSection detail="à télécharger">Mes reçus</TitreSection>
      {(() => {
        const lignesRecusAnnuels = donnees.recusAnnuels.map((r) => (
          <Ligne
            key={`annuel-${r.id}`}
            icone="document"
            ton="bleu"
            titre={`Reçu de l'année ${r.annee}`}
            sous={`${euros(r.montant)} de cotisations versées`}
            droite={<Telecharger href={`/api/membre/recus/${r.id}/pdf`} libelle="PDF" />}
          />
        ));
        const lignesPaiements = paiements.map((p) => {
          const titre = p.type === "Cotisation" && p.moisConcerne ? libelleMois(p.moisConcerne).replace(/^./, (c) => c.toUpperCase()) : (LIBELLES_TYPE[p.type] ?? p.type);
          const sous = `${LIBELLES_MODE[p.mode] ?? p.mode}${p.type !== "Cotisation" && p.moisConcerne ? ` · ${libelleMois(p.moisConcerne)}` : ""}`;
          if (p.statut === "en_attente_validation") {
            return <Ligne key={p.id} icone="horloge" ton="or" titre={titre} sous={sous} droite={<><b className="block text-[15px] font-extrabold tabular-nums">{euros(p.montant)}</b><Pastille ton="att">En attente</Pastille></>} />;
          }
          if (p.statut === "refuse") {
            return <Ligne key={p.id} icone="croix" ton="rouge" titre={titre} sous={sous} droite={<><b className="block text-[15px] font-extrabold tabular-nums">{euros(p.montant)}</b><Pastille ton="ko">Refusé</Pastille></>} />;
          }
          return (
            <Ligne
              key={p.id}
              icone="coche"
              ton="vert"
              titre={titre}
              sous={sous}
              droite={
                <>
                  <b className="block text-[15px] font-extrabold tabular-nums">{euros(p.montant)}</b>
                  {p.recuId && <Telecharger href={`/api/membre/recus/${p.recuId}/pdf`} libelle="Reçu" />}
                </>
              }
            />
          );
        });
        const toutesLesLignes = [...lignesRecusAnnuels, ...lignesPaiements];

        return (
          <div className="flex flex-col gap-2">
            {toutesLesLignes.slice(0, nombreAffiche)}
            {toutesLesLignes.length === 0 && (
              <Carte>
                <p className="m-0 text-sm text-[var(--ea-encre-2)] text-center py-3">Aucun paiement enregistré pour le moment.</p>
              </Carte>
            )}
            {nombreAffiche < toutesLesLignes.length && (
              <button
                type="button"
                onClick={() => setNombreAffiche((n) => n + PAGE_RECUS)}
                className="rounded-xl border-2 border-[var(--ea-vert)] bg-[var(--ea-vert-pale)] text-[var(--ea-vert)] text-sm font-extrabold px-4 py-2.5 cursor-pointer"
              >
                Voir 6 de plus
              </button>
            )}
          </div>
        );
      })()}
    </>
  );
}

function Ligne({ icone, ton, titre, sous, droite }: { icone: string; ton: "vert" | "or" | "rouge" | "bleu"; titre: string; sous: string; droite: React.ReactNode }) {
  const tons = {
    vert: "bg-[var(--ea-vert-pale)] text-[var(--ea-vert)]",
    or: "bg-[var(--ea-or-pale)] text-[var(--ea-or-encre)]",
    rouge: "bg-[var(--ea-rouge-pale)] text-[var(--ea-rouge)]",
    bleu: "bg-[var(--ea-bleu-pale)] text-[var(--ea-bleu)]",
  };
  return (
    <div className="flex items-center gap-3 rounded-xl border-2 border-[var(--ea-ligne-2)] bg-white px-3 py-2.5">
      <span className={`w-10 h-10 rounded-full flex items-center justify-center flex-none ${tons[ton]}`}>
        <Icone nom={icone} className="w-5 h-5" />
      </span>
      <div className="flex-1 min-w-0 leading-tight">
        <div className="text-[15px] font-extrabold">{titre}</div>
        <div className="text-xs text-[var(--ea-encre-2)]">{sous}</div>
      </div>
      <div className="text-right flex flex-col items-end gap-1 flex-none">{droite}</div>
    </div>
  );
}

function Telecharger({ href, libelle }: { href: string; libelle: string }) {
  return (
    <a href={href} className="inline-flex items-center gap-1 rounded-lg border-2 border-[var(--ea-vert)] bg-[var(--ea-vert-pale)] text-[var(--ea-vert)] text-xs font-extrabold px-2.5 py-1.5 no-underline">
      <Icone nom="telecharger" className="w-3.5 h-3.5" />
      {libelle}
    </a>
  );
}
