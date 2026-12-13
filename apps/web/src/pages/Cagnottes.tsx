import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";
import { exporterCSV, exporterExcel, type ColonneExport } from "../lib/exporter";
import type { Utilisateur } from "../hooks/useSession";

const COLONNES_EXPORT: ColonneExport[] = [
  { cle: "titre", titre: "Titre" },
  { cle: "statut", titre: "Statut" },
  { cle: "dossierDecesNom", titre: "Dossier de décès lié" },
  { cle: "objectif", titre: "Objectif", type: "montant" },
  { cle: "collecte", titre: "Collecte", type: "montant" },
  { cle: "nbContributions", titre: "Nombre de contributions", type: "nombre" },
];

interface LigneCagnotte {
  id: number;
  titre: string;
  objectif: number | null;
  statut: string;
  collecte: number;
  nbContributions: number;
  dossierDecesNom: string | null;
}

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

export function Cagnottes({ utilisateur }: { utilisateur: Utilisateur }) {
  const [resultats, setResultats] = useState<LigneCagnotte[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  const [titre, setTitre] = useState("");
  const [objectif, setObjectif] = useState("");
  const [description, setDescription] = useState("");

  const peutEcrire = utilisateur.role === "Administrateur" || utilisateur.role === "Tresorier";
  const peutExporter = ["Administrateur", "Tresorier", "Comptable"].includes(utilisateur.role);

  async function exporter(format: "csv" | "excel") {
    if (!resultats) return;
    const options = {
      nomFichier: `cagnottes.${format === "csv" ? "csv" : "xlsx"}`,
      titre: "Cagnottes de solidarité",
      colonnes: COLONNES_EXPORT,
      lignes: resultats as unknown as Record<string, unknown>[],
      typeAudit: "cagnottes",
    };
    if (format === "csv") await exporterCSV(options);
    else await exporterExcel(options);
  }

  function charger() {
    api<{ resultats: LigneCagnotte[] }>("/cagnottes")
      .then((d) => setResultats(d.resultats))
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(charger, []);

  async function creer() {
    if (!titre.trim()) return;
    try {
      await api("/cagnottes", {
        method: "POST",
        body: JSON.stringify({
          titre,
          description: description || undefined,
          objectif: objectif ? Math.round(parseFloat(objectif) * 100) : undefined,
        }),
      });
      setFormulaireOuvert(false);
      setTitre("");
      setObjectif("");
      setDescription("");
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    }
  }

  return (
    <div className="max-w-4xl flex flex-col gap-5">
      <div className="flex justify-between items-start gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold m-0">Cagnottes de solidarité</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1.5 max-w-lg">
            Collectes ponctuelles pour des actions solidaires, pour un adhérent ou pour un foyer en difficulté, liées ou non à un dossier de décès.
          </p>
        </div>
        <div className="flex gap-2">
          {peutExporter && (
            <>
              <Button variante="secondaire" onClick={() => exporter("csv")} disabled={!resultats}>
                ⬇ CSV
              </Button>
              <Button variante="secondaire" onClick={() => exporter("excel")} disabled={!resultats}>
                ⬇ Excel
              </Button>
            </>
          )}
          {peutEcrire && <Button onClick={() => setFormulaireOuvert((v) => !v)}>+ Nouvelle cagnotte</Button>}
        </div>
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}

      {formulaireOuvert && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-3.5">
          <h2 className="text-base font-extrabold m-0">Nouvelle cagnotte</h2>
          <div className="flex gap-3 flex-wrap">
            <label className="flex flex-col gap-1.5 text-sm font-semibold flex-1 min-w-[220px]">
              Titre
              <input value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Soutien à la famille…"
                className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Objectif (€, facultatif)
              <input type="number" value={objectif} onChange={(e) => setObjectif(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm w-32" />
            </label>
          </div>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Description
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm resize-y" />
          </label>
          <div className="flex justify-end gap-2">
            <Button variante="secondaire" onClick={() => setFormulaireOuvert(false)}>Annuler</Button>
            <Button onClick={creer} disabled={!titre.trim()}>Créer</Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {resultats?.map((cg) => {
          const pourcentage = cg.objectif ? Math.min(100, Math.round((cg.collecte / cg.objectif) * 100)) : null;
          return (
            <Link
              key={cg.id}
              to={`/cagnottes/${cg.id}`}
              className="no-underline text-[var(--color-text)] bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-3"
            >
              <div className="flex justify-between items-start gap-2.5">
                <div className="font-extrabold text-[15px]">{cg.titre}</div>
                <Badge statut={cg.statut === "Ouverte" ? "succes" : "neutre"}>{cg.statut}</Badge>
              </div>
              {cg.dossierDecesNom && (
                <div className="text-xs text-[var(--color-text-muted)]">Liée au dossier de décès de {cg.dossierDecesNom}</div>
              )}
              <div>
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="font-bold">{euros(cg.collecte)}</span>
                  {cg.objectif != null && <span className="text-[var(--color-text-muted)]">sur {euros(cg.objectif)}</span>}
                </div>
                {pourcentage != null && (
                  <div className="h-2 rounded-full bg-[var(--color-surface-2)] overflow-hidden">
                    <div className="h-full rounded-full bg-[var(--color-primary)]" style={{ width: `${pourcentage}%` }} />
                  </div>
                )}
              </div>
              <div className="text-xs text-[var(--color-text-muted)]">{cg.nbContributions} contribution(s)</div>
            </Link>
          );
        })}
      </div>
      {resultats && resultats.length === 0 && (
        <div className="text-sm text-[var(--color-text-muted)] bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-6 text-center">
          Aucune cagnotte pour l'instant.
        </div>
      )}
      {!resultats && !erreur && <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>}
    </div>
  );
}
