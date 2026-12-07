import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";
import { exporterCSV, exporterExcel, type ColonneExport } from "../lib/exporter";
import type { Utilisateur } from "../hooks/useSession";

interface Cagnotte {
  id: number;
  titre: string;
  description: string | null;
  objectif: number | null;
  statut: string;
  dossierDecesNom: string | null;
}

interface Contribution {
  id: number;
  nom: string;
  compteNumero: number | null;
  montant: number;
  mode: string;
  creeLe: string;
}

const STATUTS = ["Ouverte", "Clôturée"] as const;
const MODES = ["Especes", "Virement", "Wero", "Cheque", "Carte", "Autre"] as const;
const LIBELLES_MODE: Record<string, string> = { Especes: "Espèces", Virement: "Virement", Wero: "Wero", Cheque: "Chèque", Carte: "Carte", Autre: "Autre" };

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

const COLONNES_EXPORT: ColonneExport[] = [
  { cle: "nom", titre: "Contributeur" },
  { cle: "compteNumero", titre: "N° compte" },
  { cle: "montant", titre: "Montant", type: "montant" },
  { cle: "mode", titre: "Mode" },
  { cle: "creeLe", titre: "Date", type: "date" },
];

export function DetailCagnotte({ utilisateur }: { utilisateur: Utilisateur }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [cagnotte, setCagnotte] = useState<Cagnotte | null>(null);
  const [contributions, setContributions] = useState<Contribution[] | null>(null);
  const [collecte, setCollecte] = useState(0);
  const [erreur, setErreur] = useState<string | null>(null);
  const [nouveauNom, setNouveauNom] = useState("");
  const [nouveauMontant, setNouveauMontant] = useState("");
  const [nouveauMode, setNouveauMode] = useState<string>("Especes");

  const peutEcrire = utilisateur.role === "Administrateur" || utilisateur.role === "Tresorier";
  const peutExporter = ["Administrateur", "Tresorier", "Comptable"].includes(utilisateur.role);

  async function exporter(format: "csv" | "excel") {
    if (!contributions || !cagnotte) return;
    const options = {
      nomFichier: `cagnotte-${cagnotte.titre.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.${format === "csv" ? "csv" : "xlsx"}`,
      titre: `Contributions — ${cagnotte.titre}`,
      colonnes: COLONNES_EXPORT,
      lignes: contributions as unknown as Record<string, unknown>[],
      typeAudit: "cagnotte_contributions",
    };
    if (format === "csv") await exporterCSV(options);
    else await exporterExcel(options);
  }

  function charger() {
    api<{ cagnotte: Cagnotte; contributions: Contribution[]; collecte: number }>(`/cagnottes/${id}`)
      .then((d) => {
        setCagnotte(d.cagnotte);
        setContributions(d.contributions);
        setCollecte(d.collecte);
      })
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(charger, [id]);

  async function changerStatut(statut: string) {
    try {
      const maj = await api<Cagnotte>(`/cagnottes/${id}`, { method: "PUT", body: JSON.stringify({ statut }) });
      setCagnotte(maj);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    }
  }

  async function ajouterContribution() {
    const montant = parseFloat(nouveauMontant);
    if (!nouveauNom.trim() || !montant || montant <= 0) return;
    try {
      await api(`/cagnottes/${id}/contributions`, {
        method: "POST",
        body: JSON.stringify({ identifiant: nouveauNom, montant: Math.round(montant * 100), mode: nouveauMode }),
      });
      setNouveauNom("");
      setNouveauMontant("");
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    }
  }

  if (erreur) return <div className="text-sm text-[var(--color-danger)]">{erreur}</div>;
  if (!cagnotte || !contributions) return <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>;

  const pourcentage = cagnotte.objectif ? Math.min(100, Math.round((collecte / cagnotte.objectif) * 100)) : null;

  return (
    <div className="max-w-2xl flex flex-col gap-5">
      <button onClick={() => navigate("/cagnottes")} className="text-sm font-semibold self-start bg-transparent border-none cursor-pointer text-[var(--color-primary)]">
        ← Cagnottes
      </button>

      <div className="flex justify-between items-start gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-extrabold m-0">{cagnotte.titre}</h1>
          {cagnotte.dossierDecesNom && (
            <div className="text-[13px] text-[var(--color-text-muted)] mt-1">Liée au dossier de décès de {cagnotte.dossierDecesNom}</div>
          )}
        </div>
        {peutEcrire ? (
          <select
            value={cagnotte.statut}
            onChange={(e) => changerStatut(e.target.value)}
            className="px-3.5 py-2 rounded-lg border border-[var(--color-border)] text-sm font-bold"
          >
            {STATUTS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        ) : (
          <span className="text-sm font-bold">{cagnotte.statut}</span>
        )}
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-3">
        <div className="flex justify-between items-baseline">
          <span className="text-2xl font-extrabold">{euros(collecte)}</span>
          {cagnotte.objectif != null && <span className="text-sm text-[var(--color-text-muted)]">sur un objectif de {euros(cagnotte.objectif)}</span>}
        </div>
        {pourcentage != null && (
          <div className="h-2.5 rounded-full bg-[var(--color-surface-2)] overflow-hidden">
            <div className="h-full rounded-full bg-[var(--color-primary)]" style={{ width: `${pourcentage}%` }} />
          </div>
        )}
        {cagnotte.description && <p className="m-0 text-sm text-[var(--color-text-muted)]">{cagnotte.description}</p>}
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-3.5">
        <div className="flex justify-between items-center gap-2 flex-wrap">
          <h2 className="text-base font-extrabold m-0">Contributions</h2>
          {peutExporter && (
            <div className="flex gap-2">
              <Button variante="secondaire" onClick={() => exporter("csv")} disabled={contributions.length === 0}>
                ⬇ CSV
              </Button>
              <Button variante="secondaire" onClick={() => exporter("excel")} disabled={contributions.length === 0}>
                ⬇ Excel
              </Button>
            </div>
          )}
        </div>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
              <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Contributeur</th>
              <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Montant</th>
              <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Mode</th>
              <th className="py-1.5 border-b border-[var(--color-border)]">Date</th>
            </tr>
          </thead>
          <tbody>
            {contributions.map((ct) => (
              <tr key={ct.id}>
                <td className="py-1.5 pr-3 border-b border-[var(--color-border)] font-semibold">{ct.nom}</td>
                <td className="py-1.5 pr-3 border-b border-[var(--color-border)] font-bold">{euros(ct.montant)}</td>
                <td className="py-1.5 pr-3 border-b border-[var(--color-border)] text-[var(--color-text-muted)]">{LIBELLES_MODE[ct.mode] ?? ct.mode}</td>
                <td className="py-1.5 border-b border-[var(--color-border)] text-[var(--color-text-muted)]">{new Date(ct.creeLe).toLocaleDateString("fr-FR")}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {contributions.length === 0 && <div className="text-sm text-[var(--color-text-muted)] text-center py-3">Aucune contribution pour l'instant.</div>}

        {peutEcrire && (
          <div className="flex gap-2.5 flex-wrap border-t border-[var(--color-border)] pt-3.5">
            <input
              value={nouveauNom}
              onChange={(e) => setNouveauNom(e.target.value)}
              placeholder="N° de compte ou nom…"
              className="flex-1 min-w-[160px] px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
            />
            <input
              type="number"
              value={nouveauMontant}
              onChange={(e) => setNouveauMontant(e.target.value)}
              placeholder="Montant (€)"
              className="w-28 px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
            />
            <select value={nouveauMode} onChange={(e) => setNouveauMode(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm">
              {MODES.map((m) => (
                <option key={m} value={m}>{LIBELLES_MODE[m]}</option>
              ))}
            </select>
            <Button onClick={ajouterContribution}>Ajouter</Button>
          </div>
        )}
      </div>
    </div>
  );
}
