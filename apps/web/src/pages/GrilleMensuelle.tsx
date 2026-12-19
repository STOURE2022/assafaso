import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";
import { exporterCSV, exporterExcel, type ColonneExport } from "../lib/exporter";

interface LigneGrille {
  numero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  statut: string;
  total: number;
  [cle: string]: unknown;
}

const MOIS_LIBELLES = ["Jan", "Fév", "Mar", "Avr", "Mai", "Jun", "Jul", "Aoû", "Sep", "Oct", "Nov", "Déc"];

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function colonnesExport(): ColonneExport[] {
  const cols: ColonneExport[] = [
    { cle: "numero", titre: "N° compte" },
    { cle: "nomPayeur", titre: "Nom" },
    { cle: "prenomsPayeur", titre: "Prénoms" },
  ];
  MOIS_LIBELLES.forEach((libelle, i) => cols.push({ cle: `mois_${i + 1}`, titre: libelle, type: "montant" }));
  cols.push({ cle: "total", titre: "Total annuel", type: "montant" });
  return cols;
}

export function GrilleMensuelle() {
  const navigate = useNavigate();
  const [annee, setAnnee] = useState(new Date().getFullYear());
  const [statutFiltre, setStatutFiltre] = useState<"tous" | "actif" | "clos">("tous");
  const [donnees, setDonnees] = useState<{ resultats: LigneGrille[] } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    api<{ annee: number; resultats: LigneGrille[] }>(`/exports/grille-mensuelle?annee=${annee}`)
      .then(setDonnees)
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }, [annee]);

  const lignesFiltrees = (donnees?.resultats ?? []).filter(
    (l) => statutFiltre === "tous" || (statutFiltre === "actif" ? l.statut === "Actif" : l.statut !== "Actif")
  );

  const totauxMensuels = MOIS_LIBELLES.map((_, i) => lignesFiltrees.reduce((s, l) => s + ((l[`mois_${i + 1}`] as number) ?? 0), 0));
  const totalGeneral = totauxMensuels.reduce((s, v) => s + v, 0);

  async function exporter(format: "csv" | "excel") {
    if (!donnees) return;
    const options = {
      nomFichier: `grille-mensuelle-${annee}.${format === "csv" ? "csv" : "xlsx"}`,
      titre: `Grille mensuelle ${annee}`,
      colonnes: colonnesExport(),
      lignes: lignesFiltrees,
      periode: String(annee),
      typeAudit: "grille_mensuelle",
      filtres: { annee, statut: statutFiltre },
    };
    if (format === "csv") await exporterCSV(options);
    else await exporterExcel(options);
  }

  return (
    <div className="max-w-6xl flex flex-col gap-5">
      <button onClick={() => navigate("/comptes")} className="text-sm font-semibold self-start bg-transparent border-none cursor-pointer text-[var(--color-primary)]">
        ← Retour aux comptes
      </button>

      <div className="flex justify-between items-start gap-4 flex-wrap">
        <h1 className="text-2xl font-extrabold m-0">Grille mensuelle</h1>
        <div className="flex gap-2 items-center flex-wrap">
          <select
            value={annee}
            onChange={(e) => setAnnee(Number(e.target.value))}
            className="text-sm border border-[var(--color-border)] rounded-lg px-2.5 py-2"
          >
            {[annee - 1, annee, annee + 1].map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <select
            value={statutFiltre}
            onChange={(e) => setStatutFiltre(e.target.value as "tous" | "actif" | "clos")}
            className="text-sm border border-[var(--color-border)] rounded-lg px-2.5 py-2"
          >
            <option value="tous">Tous les statuts</option>
            <option value="actif">Actifs</option>
            <option value="clos">Clos</option>
          </select>
          <Button variante="secondaire" onClick={() => exporter("csv")} disabled={!donnees}>
            ⬇ Exporter en CSV
          </Button>
          <Button onClick={() => exporter("excel")} disabled={!donnees}>
            ⬇ Exporter en Excel
          </Button>
        </div>
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}
      {!donnees && !erreur && <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>}

      {donnees && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-auto" style={{ maxHeight: 640 }}>
          <table className="border-collapse" style={{ minWidth: 1100 }}>
            <thead className="sticky top-0 bg-[var(--color-surface)]">
              <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                <th className="py-1.5 px-2 border-b border-[var(--color-border)] whitespace-nowrap">N°</th>
                <th className="py-1.5 px-2 border-b border-[var(--color-border)] whitespace-nowrap">Titulaire</th>
                {MOIS_LIBELLES.map((m) => (
                  <th key={m} className="py-1.5 px-2 border-b border-[var(--color-border)] text-center">
                    {m}
                  </th>
                ))}
                <th className="py-1.5 px-2 border-b border-[var(--color-border)] text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {lignesFiltrees.map((l) => (
                <tr key={l.numero}>
                  <td className="py-1 px-2 border-b border-[var(--color-border)] font-mono text-xs text-[var(--color-text-muted)] whitespace-nowrap">
                    {l.numero}
                  </td>
                  <td className="py-1 px-2 border-b border-[var(--color-border)] text-xs font-semibold whitespace-nowrap">
                    {l.nomPayeur} {l.prenomsPayeur}
                  </td>
                  {MOIS_LIBELLES.map((_, i) => {
                    const montant = (l[`mois_${i + 1}`] as number) ?? 0;
                    return (
                      <td
                        key={i}
                        className="py-1 px-2 border-b border-[var(--color-border)] text-center text-xs font-bold"
                        style={
                          montant > 0
                            ? { background: "var(--color-success-bg)", color: "var(--color-success)" }
                            : { color: "var(--color-text-muted)" }
                        }
                      >
                        {montant > 0 ? euros(montant) : "·"}
                      </td>
                    );
                  })}
                  <td className="py-1 px-2 border-b border-[var(--color-border)] text-right text-xs font-extrabold">{euros(l.total)} €</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[var(--color-surface-2)] font-extrabold text-xs">
                <td className="py-2 px-2" colSpan={2}>
                  Total encaissé
                </td>
                {totauxMensuels.map((t, i) => (
                  <td key={i} className="py-2 px-2 text-center">
                    {euros(t)}
                  </td>
                ))}
                <td className="py-2 px-2 text-right">{euros(totalGeneral)} €</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
