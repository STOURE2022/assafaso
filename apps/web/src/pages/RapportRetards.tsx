import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { BadgeNiveau } from "../components/ui/BadgeNiveau";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";
import { exporterCSV, exporterExcel, type ColonneExport } from "../lib/exporter";

interface LigneRetard {
  numero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  niveau: number;
  moisRetard: number;
  dernierMoisRegle: string | null;
  resteTotal: number;
  telephone: string | null;
  derniereRelance: string | null;
}

interface LigneClos {
  numero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  statut: string;
  solde: number;
}

const COLONNES_RETARD: ColonneExport[] = [
  { cle: "numero", titre: "N° compte" },
  { cle: "nomPayeur", titre: "Nom" },
  { cle: "prenomsPayeur", titre: "Prénoms" },
  { cle: "niveau", titre: "Niveau", type: "nombre" },
  { cle: "moisRetard", titre: "Mois de retard", type: "nombre" },
  { cle: "dernierMoisRegle", titre: "Dernier mois réglé" },
  { cle: "resteTotal", titre: "Reste", type: "montant" },
  { cle: "telephone", titre: "Téléphone" },
  { cle: "derniereRelance", titre: "Dernière relance" },
];

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

export function RapportRetards() {
  const navigate = useNavigate();
  const [donnees, setDonnees] = useState<{ moisRef: string; enRetard: LigneRetard[]; closAvecSolde: LigneClos[] } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [niveauFiltre, setNiveauFiltre] = useState("tous");

  useEffect(() => {
    api<{ moisRef: string; enRetard: LigneRetard[]; closAvecSolde: LigneClos[] }>("/exports/rapport-retards")
      .then(setDonnees)
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }, []);

  const lignesFiltrees = (donnees?.enRetard ?? []).filter((l) => niveauFiltre === "tous" || String(l.niveau) === niveauFiltre);

  async function exporter(format: "csv" | "excel") {
    if (!donnees) return;
    const options = {
      nomFichier: `rapport-retards.${format === "csv" ? "csv" : "xlsx"}`,
      titre: "Rapport des retards",
      colonnes: COLONNES_RETARD,
      lignes: lignesFiltrees as unknown as Record<string, unknown>[],
      typeAudit: "rapport_retards",
      filtres: { niveau: niveauFiltre },
    };
    if (format === "csv") await exporterCSV(options);
    else await exporterExcel(options);
  }

  return (
    <div className="max-w-5xl flex flex-col gap-5">
      <button onClick={() => navigate("/comptes")} className="text-sm font-semibold self-start bg-transparent border-none cursor-pointer text-[var(--color-primary)]">
        ← Retour aux comptes
      </button>

      <div className="flex justify-between items-start gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold m-0">Rapport des retards</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">Trié par mois de retard puis montant.</p>
        </div>
        <div className="flex gap-2 items-center flex-wrap">
          <select
            value={niveauFiltre}
            onChange={(e) => setNiveauFiltre(e.target.value)}
            className="text-sm border border-[var(--color-border)] rounded-lg px-2.5 py-2"
          >
            <option value="tous">Tous niveaux</option>
            <option value="1">Niveau 1</option>
            <option value="2">Niveau 2</option>
            <option value="3">Niveau 3</option>
            <option value="4">Niveau 4</option>
          </select>
          <Button variante="secondaire" onClick={() => exporter("csv")} disabled={!donnees}>
            ⬇ CSV
          </Button>
          <Button onClick={() => exporter("excel")} disabled={!donnees}>
            ⬇ Excel
          </Button>
        </div>
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}
      {!donnees && !erreur && <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>}

      {donnees && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                <th className="py-2 px-3 border-b border-[var(--color-border)]">N°</th>
                <th className="py-2 px-3 border-b border-[var(--color-border)]">Titulaire</th>
                <th className="py-2 px-3 border-b border-[var(--color-border)]">Niveau</th>
                <th className="py-2 px-3 border-b border-[var(--color-border)]">Retard</th>
                <th className="py-2 px-3 border-b border-[var(--color-border)]">Dernier mois réglé</th>
                <th className="py-2 px-3 border-b border-[var(--color-border)]">Reste</th>
                <th className="py-2 px-3 border-b border-[var(--color-border)]">Téléphone</th>
                <th className="py-2 px-3 border-b border-[var(--color-border)]"></th>
              </tr>
            </thead>
            <tbody>
              {lignesFiltrees.map((l) => (
                <tr key={l.numero}>
                  <td className="py-2 px-3 border-b border-[var(--color-border)] font-mono text-sm text-[var(--color-text-muted)]">{l.numero}</td>
                  <td className="py-2 px-3 border-b border-[var(--color-border)] text-sm font-semibold">
                    {l.nomPayeur} {l.prenomsPayeur}
                  </td>
                  <td className="py-2 px-3 border-b border-[var(--color-border)]">
                    <BadgeNiveau niveau={l.niveau as 1 | 2 | 3 | 4}>Niveau {l.niveau}</BadgeNiveau>
                  </td>
                  <td className="py-2 px-3 border-b border-[var(--color-border)] text-sm">{l.moisRetard} mois</td>
                  <td className="py-2 px-3 border-b border-[var(--color-border)] text-sm">{l.dernierMoisRegle?.slice(0, 7) ?? "—"}</td>
                  <td className="py-2 px-3 border-b border-[var(--color-border)] text-sm font-bold">{euros(l.resteTotal)}</td>
                  <td className="py-2 px-3 border-b border-[var(--color-border)] text-sm text-[var(--color-text-muted)]">
                    {l.telephone ?? (l.telephone === null ? "—" : "masqué")}
                  </td>
                  <td className="py-2 px-3 border-b border-[var(--color-border)] text-sm">
                    <Link to={`/comptes/${l.numero}`}>Voir →</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {lignesFiltrees.length === 0 && <div className="text-sm text-[var(--color-text-muted)] p-6 text-center">Aucun compte en retard pour ce filtre.</div>}
        </div>
      )}

      {donnees && donnees.closAvecSolde.length > 0 && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
          <h2 className="text-base font-extrabold m-0 mb-1">Comptes clos avec solde</h2>
          <p className="text-xs text-[var(--color-text-muted)] mb-3.5">Exclus des relances.</p>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">N°</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Titulaire</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Statut</th>
                <th className="py-1.5 border-b border-[var(--color-border)]">Solde</th>
              </tr>
            </thead>
            <tbody>
              {donnees.closAvecSolde.map((l) => (
                <tr key={l.numero}>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)] font-mono text-[var(--color-text-muted)]">{l.numero}</td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)] font-semibold">
                    {l.nomPayeur} {l.prenomsPayeur}
                  </td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">
                    <Badge statut="neutre">{l.statut}</Badge>
                  </td>
                  <td className="py-1.5 border-b border-[var(--color-border)] font-bold">{euros(l.solde)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
