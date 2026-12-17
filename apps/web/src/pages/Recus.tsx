import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";
import { exporterCSV, exporterExcel, type ColonneExport } from "../lib/exporter";
import type { Utilisateur } from "../hooks/useSession";

interface LigneRecu {
  id: number;
  numero: string;
  type: "Recu" | "Avoir";
  date: string;
  compteNumero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  periodeLibelle: string | null;
  montant: number;
  mode: string | null;
  paiementAnnule: boolean;
  typeAnnulation: "ErreurSaisie" | "Rembourse" | null;
  dateRemboursement: string | null;
  avoirLie: string | null;
  recuOrigineNumero: string | null;
}

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

const LIBELLES_MODE: Record<string, string> = { Especes: "Espèces", Virement: "Virement", Wero: "Wero", Cheque: "Chèque", Carte: "Carte", Autre: "Autre" };

const COLONNES_EXPORT: ColonneExport[] = [
  { cle: "numero", titre: "N° reçu" },
  { cle: "date", titre: "Date", type: "date" },
  { cle: "compteNumero", titre: "N° compte" },
  { cle: "nomPayeur", titre: "Nom" },
  { cle: "prenomsPayeur", titre: "Prénoms" },
  { cle: "periodeLibelle", titre: "Période couverte" },
  { cle: "montant", titre: "Montant", type: "montant" },
  { cle: "mode", titre: "Mode" },
  { cle: "type", titre: "Type" },
];

export function Recus({ utilisateur }: { utilisateur: Utilisateur }) {
  const [recherche, setRecherche] = useState("");
  const [annee, setAnnee] = useState("toutes");
  const [resultats, setResultats] = useState<LigneRecu[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const peutExporter = ["Administrateur", "Tresorier", "Secretaire", "Comptable"].includes(utilisateur.role);

  async function exporter(format: "csv" | "excel") {
    if (!resultats) return;
    const options = {
      nomFichier: `recus.${format === "csv" ? "csv" : "xlsx"}`,
      titre: "Reçus de paiement",
      colonnes: COLONNES_EXPORT,
      lignes: resultats as unknown as Record<string, unknown>[],
      typeAudit: "recus",
      filtres: { recherche, annee },
    };
    if (format === "csv") await exporterCSV(options);
    else await exporterExcel(options);
  }

  useEffect(() => {
    const params = new URLSearchParams();
    if (recherche) params.set("recherche", recherche);
    if (annee !== "toutes") params.set("annee", annee);
    const identifiant = setTimeout(() => {
      api<{ resultats: LigneRecu[] }>(`/recus?${params.toString()}`)
        .then((d) => setResultats(d.resultats))
        .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
    }, 150);
    return () => clearTimeout(identifiant);
  }, [recherche, annee]);

  return (
    <div className="max-w-5xl flex flex-col gap-5">
      <div className="flex justify-between items-start gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold m-0">Reçus de paiement</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            Généré automatiquement à chaque paiement validé. Un paiement annulé n'efface jamais son reçu : un avoir lié est émis à la
            place.
          </p>
        </div>
        {peutExporter && (
          <div className="flex gap-2">
            <Button variante="secondaire" onClick={() => exporter("csv")} disabled={!resultats}>
              ⬇ CSV
            </Button>
            <Button onClick={() => exporter("excel")} disabled={!resultats}>
              ⬇ Excel
            </Button>
          </div>
        )}
      </div>

      <Link
        to="/recus-annuels"
        className="flex items-center justify-between gap-4 bg-[var(--color-primary)]/10 border-2 border-[var(--color-primary)]/30 rounded-2xl px-5 py-4 no-underline hover:bg-[var(--color-primary)]/15 hover:border-[var(--color-primary)]/50 transition"
      >
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[var(--color-primary)] text-white flex items-center justify-center text-xl flex-none">
            📅
          </div>
          <div>
            <div className="font-extrabold text-[var(--color-text)]">Reçus annuels de cotisations</div>
            <div className="text-sm text-[var(--color-text-muted)]">
              Envoyés automatiquement aux comptes à jour · génération manuelle disponible pour les autres.
            </div>
          </div>
        </div>
        <span className="text-[var(--color-primary)] font-extrabold text-xl flex-none">→</span>
      </Link>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-4">
        <div className="flex gap-2.5 flex-wrap items-center">
          <input
            aria-label="Rechercher un reçu"
            placeholder="Rechercher un compte, un nom, un numéro de reçu…"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            className="flex-1 min-w-[260px] px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
          />
          <select
            aria-label="Filtrer par année"
            value={annee}
            onChange={(e) => setAnnee(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
          >
            <option value="toutes">Toutes les années</option>
            <option value="2026">2026</option>
            <option value="2025">2025</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">N° reçu</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Date</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Compte</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Titulaire</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Période couverte</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Montant</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Mode</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Statut</th>
                <th className="py-1.5 border-b border-[var(--color-border)]"></th>
              </tr>
            </thead>
            <tbody>
              {resultats?.map((r) => (
                <tr key={r.id}>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)] font-mono font-bold">{r.numero}</td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">{new Date(r.date).toLocaleDateString("fr-FR")}</td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)] font-mono">{r.compteNumero}</td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)] font-semibold">
                    {r.nomPayeur} {r.prenomsPayeur}
                  </td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">{r.periodeLibelle ?? "—"}</td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)] font-bold">{euros(r.montant)}</td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">{r.mode ? LIBELLES_MODE[r.mode] ?? r.mode : "—"}</td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">
                    {r.type === "Avoir" ? (
                      <Badge statut="attention">Avoir{r.recuOrigineNumero ? ` · lié à ${r.recuOrigineNumero}` : ""}</Badge>
                    ) : r.paiementAnnule ? (
                      <>
                        <Badge statut="neutre">Annulé{r.avoirLie ? ` · voir ${r.avoirLie}` : ""}</Badge>
                        {r.typeAnnulation === "Rembourse" && (
                          <div className="text-[11px] font-bold text-[var(--color-warning)] mt-0.5">
                            Remboursé{r.dateRemboursement ? ` le ${new Date(r.dateRemboursement).toLocaleDateString("fr-FR")}` : ""}
                          </div>
                        )}
                      </>
                    ) : (
                      <Badge statut="succes">Émis</Badge>
                    )}
                  </td>
                  <td className="py-1.5 border-b border-[var(--color-border)] text-right">
                    <a href={`/api/recus/${r.id}/pdf`} className="font-bold text-[var(--color-primary)] no-underline text-xs">
                      ⭳ PDF
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!resultats && !erreur && <div className="py-6 text-center text-sm text-[var(--color-text-muted)]">Chargement…</div>}
          {resultats && resultats.length === 0 && (
            <div className="py-6 text-center text-sm text-[var(--color-text-muted)]">Aucun reçu ne correspond à ce filtre.</div>
          )}
        </div>
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 text-xs text-[var(--color-text-muted)] flex flex-col gap-1">
        <div>
          <strong className="text-[var(--color-text)]">Numérotation :</strong> séquentielle et annuelle, format R-AAAA-NNNN, sans
          trou.
        </div>
        <div>
          <strong className="text-[var(--color-text)]">Stockage :</strong> PDF conservé dans R2 ; le téléchargement passe toujours par
          l'API, jamais par un lien public direct.
        </div>
      </div>
    </div>
  );
}
