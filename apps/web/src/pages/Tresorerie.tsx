import { useEffect, useMemo, useState } from "react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";
import type { Utilisateur } from "../hooks/useSession";

interface ResumeAnnee {
  annee: number;
  report: number;
  recettes: number;
  depenses: number;
  soldeFin: number;
}

interface Mouvement {
  id: number;
  date: string;
  type: "Recette" | "Depense";
  libelle: string;
  montant: number;
  source: string | null;
}

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

function dateComplete(date: string): string {
  const [annee, mois, jour] = date.split("-");
  return `${jour}/${mois}/${annee}`;
}

const HAUTEUR_GRAPHE = 180;
const LARGEUR_BARRE = 36;
const ESPACE_BARRE = 20;

/**
 * Série unique (dépenses par année) : pas de palette catégorielle à valider
 * (une seule teinte, `--color-primary`, voir skill dataviz — les six checks
 * de la palette ne s'appliquent qu'à partir de 2 séries). Barres fines,
 * sommet arrondi 4px ancré à la ligne de base, étiquette directe au-dessus
 * (peu de barres : 2017-2026), info-bulle au survol.
 */
function GrapheDepenses({
  resumes,
  anneeSelectionnee,
  onSelectionner,
}: {
  resumes: ResumeAnnee[];
  anneeSelectionnee: number | null;
  onSelectionner: (annee: number) => void;
}) {
  const [survol, setSurvol] = useState<number | null>(null);
  const maxDepenses = Math.max(1, ...resumes.map((r) => r.depenses));
  const largeurTotale = resumes.length * (LARGEUR_BARRE + ESPACE_BARRE);

  return (
    <div className="overflow-x-auto">
      <svg width={Math.max(largeurTotale, 320)} height={HAUTEUR_GRAPHE + 48} role="img" aria-label="Dépenses par année">
        {resumes.map((r, i) => {
          const x = i * (LARGEUR_BARRE + ESPACE_BARRE);
          const h = Math.max(2, (r.depenses / maxDepenses) * HAUTEUR_GRAPHE);
          const y = HAUTEUR_GRAPHE - h;
          const selectionnee = r.annee === anneeSelectionnee;
          return (
            <g
              key={r.annee}
              onClick={() => onSelectionner(r.annee)}
              onMouseEnter={() => setSurvol(r.annee)}
              onMouseLeave={() => setSurvol(null)}
              style={{ cursor: "pointer" }}
            >
              <rect x={x} y={0} width={LARGEUR_BARRE} height={HAUTEUR_GRAPHE} fill="transparent" />
              <rect
                x={x}
                y={y}
                width={LARGEUR_BARRE}
                height={h}
                rx={4}
                fill="var(--color-primary)"
                opacity={selectionnee ? 1 : survol === r.annee ? 0.85 : 0.6}
              />
              <text x={x + LARGEUR_BARRE / 2} y={y - 6} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--color-text-muted)">
                {(r.depenses / 100).toLocaleString("fr-FR", { maximumFractionDigits: 0 })}
              </text>
              <text
                x={x + LARGEUR_BARRE / 2}
                y={HAUTEUR_GRAPHE + 20}
                textAnchor="middle"
                fontSize={12}
                fontWeight={selectionnee ? 800 : 600}
                fill={selectionnee ? "var(--color-primary)" : "var(--color-text-muted)"}
              >
                {r.annee}
              </text>
              {survol === r.annee && (
                <title>
                  {r.annee} — Dépenses {euros(r.depenses)}, recettes {euros(r.recettes)}, solde fin {euros(r.soldeFin)}
                </title>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function Tresorerie({ utilisateur }: { utilisateur: Utilisateur }) {
  const peutEcrire = utilisateur.role === "Administrateur" || utilisateur.role === "Tresorier";
  const [resumes, setResumes] = useState<ResumeAnnee[] | null>(null);
  const [anneeSelectionnee, setAnneeSelectionnee] = useState<number | null>(null);
  const [detail, setDetail] = useState<{ resume: ResumeAnnee; mouvements: Mouvement[] } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  const [type, setType] = useState<"Depense" | "Recette">("Depense");
  const [date, setDate] = useState("");
  const [libelle, setLibelle] = useState("");
  const [montant, setMontant] = useState("");
  const [enCours, setEnCours] = useState(false);

  function chargerAnnees() {
    api<{ annees: ResumeAnnee[] }>("/tresorerie/annees")
      .then((d) => {
        setResumes(d.annees);
        setAnneeSelectionnee((courante) => courante ?? d.annees.at(-1)?.annee ?? new Date().getFullYear());
      })
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(chargerAnnees, []);

  useEffect(() => {
    if (anneeSelectionnee === null) return;
    api<{ resume: ResumeAnnee; mouvements: Mouvement[] }>(`/tresorerie/${anneeSelectionnee}`)
      .then(setDetail)
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }, [anneeSelectionnee]);

  const moisParDefaut = useMemo(() => {
    if (!anneeSelectionnee) return "";
    const aujourdhui = new Date();
    return aujourdhui.getFullYear() === anneeSelectionnee ? aujourdhui.toISOString().slice(0, 10) : `${anneeSelectionnee}-12-31`;
  }, [anneeSelectionnee]);

  function ouvrirFormulaire(typeParDefaut: "Depense" | "Recette") {
    setType(typeParDefaut);
    setDate(moisParDefaut);
    setLibelle("");
    setMontant("");
    setFormulaireOuvert(true);
  }

  async function ajouterMouvement() {
    const valeur = Number(montant.replace(",", "."));
    if (!date || !libelle.trim() || !Number.isFinite(valeur) || valeur <= 0) return;
    setEnCours(true);
    setErreur(null);
    try {
      await api("/tresorerie", { method: "POST", body: JSON.stringify({ date, type, libelle: libelle.trim(), montant: Math.round(valeur * 100) }) });
      setFormulaireOuvert(false);
      chargerAnnees();
      if (anneeSelectionnee !== null) {
        const d = await api<{ resume: ResumeAnnee; mouvements: Mouvement[] }>(`/tresorerie/${anneeSelectionnee}`);
        setDetail(d);
      }
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de l'ajout.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="max-w-4xl flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold m-0">Dépenses et trésorerie</h1>
        <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-[620px]">
          Dépenses importées depuis le registre du trésorier (2017-2026) puis saisies au fil de l'eau. Le solde de chaque année se
          reporte automatiquement sur la suivante.
        </p>
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
        {resumes ? (
          <GrapheDepenses resumes={resumes} anneeSelectionnee={anneeSelectionnee} onSelectionner={setAnneeSelectionnee} />
        ) : (
          <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>
        )}
      </div>

      {detail && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4">
              <div className="text-xs font-semibold text-[var(--color-text-muted)]">Report {detail.resume.annee - 1}</div>
              <div className="text-xl font-extrabold mt-1">{euros(detail.resume.report)}</div>
            </div>
            <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4">
              <div className="text-xs font-semibold text-[var(--color-success)]">Recettes {detail.resume.annee}</div>
              <div className="text-xl font-extrabold mt-1 text-[var(--color-success)]">{euros(detail.resume.recettes)}</div>
            </div>
            <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4">
              <div className="text-xs font-semibold text-[var(--color-danger)]">Dépenses {detail.resume.annee}</div>
              <div className="text-xl font-extrabold mt-1 text-[var(--color-danger)]">{euros(detail.resume.depenses)}</div>
            </div>
            <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4">
              <div className="text-xs font-semibold text-[var(--color-text-muted)]">Solde fin {detail.resume.annee}</div>
              <div className="text-xl font-extrabold mt-1">{euros(detail.resume.soldeFin)}</div>
            </div>
          </div>

          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-hidden">
            <div className="flex justify-between items-center px-5 py-3.5 flex-wrap gap-2">
              <h2 className="text-base font-extrabold m-0">Mouvements {detail.resume.annee}</h2>
              {peutEcrire && !formulaireOuvert && (
                <div className="flex gap-2">
                  <Button variante="secondaire" onClick={() => ouvrirFormulaire("Depense")}>
                    + Dépense
                  </Button>
                  <Button variante="secondaire" onClick={() => ouvrirFormulaire("Recette")}>
                    + Recette
                  </Button>
                </div>
              )}
            </div>

            {formulaireOuvert && (
              <div className="px-5 pb-4 flex gap-2 flex-wrap items-end border-b border-[var(--color-border)]">
                <label className="flex flex-col gap-1 text-xs font-semibold">
                  Type
                  <select value={type} onChange={(e) => setType(e.target.value as "Depense" | "Recette")} className="border border-[var(--color-border)] rounded-lg px-2 py-2 text-sm">
                    <option value="Depense">Dépense</option>
                    <option value="Recette">Recette</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold">
                  Date
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="border border-[var(--color-border)] rounded-lg px-2 py-2 text-sm" />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold flex-1 min-w-[180px]">
                  Libellé
                  <input
                    value={libelle}
                    onChange={(e) => setLibelle(e.target.value)}
                    placeholder="ex. Frais d'hébergement du site web"
                    className="border border-[var(--color-border)] rounded-lg px-2 py-2 text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold w-[110px]">
                  Montant (€)
                  <input
                    value={montant}
                    onChange={(e) => setMontant(e.target.value)}
                    placeholder="0,00"
                    inputMode="decimal"
                    className="border border-[var(--color-border)] rounded-lg px-2 py-2 text-sm"
                  />
                </label>
                <Button onClick={ajouterMouvement} disabled={!date || !libelle.trim() || !montant.trim() || enCours}>
                  Ajouter
                </Button>
                <button
                  onClick={() => setFormulaireOuvert(false)}
                  className="text-xs font-bold text-[var(--color-text-muted)] bg-transparent border-none cursor-pointer px-2 py-2"
                >
                  Annuler
                </button>
              </div>
            )}

            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                  <th className="py-2 px-5 border-b border-[var(--color-border)]">Date</th>
                  <th className="py-2 px-3 border-b border-[var(--color-border)]">Type</th>
                  <th className="py-2 px-3 border-b border-[var(--color-border)]">Libellé</th>
                  <th className="py-2 px-5 border-b border-[var(--color-border)] text-right">Montant</th>
                </tr>
              </thead>
              <tbody>
                {detail.mouvements.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 px-5 border-b border-[var(--color-border)] text-[var(--color-text-muted)]">{dateComplete(m.date)}</td>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)]">
                      <Badge statut={m.type === "Recette" ? "succes" : "danger"}>{m.type === "Recette" ? "Recette" : "Dépense"}</Badge>
                    </td>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)]">{m.libelle}</td>
                    <td className="py-2.5 px-5 border-b border-[var(--color-border)] text-right font-semibold">{euros(m.montant)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {detail.mouvements.length === 0 && (
              <div className="text-sm text-[var(--color-text-muted)] text-center py-6">Aucun mouvement pour cette année.</div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
