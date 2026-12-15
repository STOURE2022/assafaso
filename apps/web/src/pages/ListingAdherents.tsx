import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";
import { exporterCSV, exporterExcel, type ColonneExport } from "../lib/exporter";

interface Personne {
  compteNumero: number;
  role: string;
  nom: string;
  prenom: string;
  sexe: string | null;
  age: number | null;
  trancheAge: string | null;
  pays: string | null;
  dateDeces: string | null;
  obsequesRapatriement: string | null;
  statut: string;
  formuleCompte: string | null;
  telephone: string | null;
  telephone2: string | null;
  telephone3: string | null;
  telephone4: string | null;
}

const COLONNES: ColonneExport[] = [
  { cle: "compteNumero", titre: "N° compte" },
  { cle: "role", titre: "Rôle" },
  { cle: "nom", titre: "Nom" },
  { cle: "prenom", titre: "Prénom" },
  { cle: "sexe", titre: "Sexe" },
  { cle: "age", titre: "Âge", type: "nombre" },
  { cle: "trancheAge", titre: "Tranche d'âge" },
  { cle: "pays", titre: "Pays" },
  { cle: "statut", titre: "Statut" },
  { cle: "telephones", titre: "Téléphone(s)" },
  { cle: "dateDeces", titre: "Décès", type: "date" },
  { cle: "obsequesRapatriement", titre: "Obsèques / rapatriement" },
];

const STATUTS_FILTRABLES = ["Actif", "Abandon", "Décédé", "Exclu"];

/**
 * Code couleur par compte (section « confort de lecture ») : une famille
 * nombreuse peut aligner beaucoup de lignes identiques visuellement — la
 * couleur, qui change à chaque nouveau N° de compte rencontré, évite de
 * glisser sans s'en rendre compte d'un ménage à l'autre en parcourant la
 * liste. Cycle sur quelques teintes plutôt qu'une couleur unique par compte
 * (il y en a trop pour rester lisible) : deux comptes consécutifs ont
 * toujours une teinte différente, c'est ce qui compte.
 */
const PALETTE_COMPTES = [
  { bordure: "#f97316", fond: "rgba(249,115,22,0.07)" },
  { bordure: "#22c55e", fond: "rgba(34,197,94,0.07)" },
  { bordure: "#3b82f6", fond: "rgba(59,130,246,0.07)" },
  { bordure: "#eab308", fond: "rgba(234,179,8,0.07)" },
  { bordure: "#ec4899", fond: "rgba(236,72,153,0.07)" },
  { bordure: "#14b8a6", fond: "rgba(20,184,166,0.07)" },
  { bordure: "#a855f7", fond: "rgba(168,85,247,0.07)" },
  { bordure: "#ef4444", fond: "rgba(239,68,68,0.07)" },
];

function badgeStatut(statut: string): "succes" | "neutre" {
  return statut === "Actif" ? "succes" : "neutre";
}

/** Un compte peut porter jusqu'à 4 numéros (section 5.2) — tous affichés, jamais seulement le premier. */
function telephonesDe(p: Personne): string[] {
  return [p.telephone, p.telephone2, p.telephone3, p.telephone4].filter((t): t is string => !!t);
}

export function ListingAdherents() {
  const navigate = useNavigate();
  const [personnes, setPersonnes] = useState<Personne[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [recherche, setRecherche] = useState("");
  const [trancheFiltre, setTrancheFiltre] = useState("toutes");
  const [statutFiltre, setStatutFiltre] = useState("toutes");

  useEffect(() => {
    api<{ resultats: Personne[] }>("/exports/listing-adherents")
      .then((d) => setPersonnes(d.resultats))
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }, []);

  const filtrees = useMemo(() => {
    if (!personnes) return [];
    const r = recherche.toLowerCase();
    return personnes.filter((p) => {
      if (r && !`${p.nom} ${p.prenom}`.toLowerCase().includes(r) && !String(p.compteNumero).includes(r)) return false;
      if (trancheFiltre !== "toutes" && p.trancheAge !== trancheFiltre) return false;
      if (statutFiltre !== "toutes" && p.statut !== statutFiltre) return false;
      return true;
    }).sort((a, b) => a.compteNumero - b.compteNumero);
  }, [personnes, recherche, trancheFiltre, statutFiltre]);

  async function exporter(format: "csv" | "excel") {
    const lignesExport = filtrees.map((p) => ({ ...p, telephones: telephonesDe(p).join(" / ") }));
    const options = {
      nomFichier: `listing-adherents.${format === "csv" ? "csv" : "xlsx"}`,
      titre: "Listing des adhérents",
      colonnes: COLONNES,
      lignes: lignesExport as unknown as Record<string, unknown>[],
      typeAudit: "listing_adherents",
      filtres: { recherche, trancheFiltre, statutFiltre },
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
          <h1 className="text-2xl font-extrabold m-0">Listing des adhérents</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">{filtrees.length} personne(s)</p>
        </div>
        <div className="flex gap-2">
          <Button variante="secondaire" onClick={() => exporter("csv")} disabled={!personnes}>
            ⬇ CSV
          </Button>
          <Button onClick={() => exporter("excel")} disabled={!personnes}>
            ⬇ Excel
          </Button>
        </div>
      </div>

      <div className="flex gap-2.5 flex-wrap bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-3.5">
        <input
          placeholder="N° de compte ou nom…"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          className="flex-1 min-w-[200px] text-sm border border-[var(--color-border)] rounded-lg px-3 py-2"
        />
        <select
          value={trancheFiltre}
          onChange={(e) => setTrancheFiltre(e.target.value)}
          className="text-sm border border-[var(--color-border)] rounded-lg px-2.5 py-2"
        >
          <option value="toutes">Toutes tranches d'âge</option>
          <option value="Moins de 18 ans">Moins de 18 ans</option>
          <option value="18 à 64 ans">18 à 64 ans</option>
          <option value="65 ans et plus">65 ans et plus</option>
        </select>
        <select
          value={statutFiltre}
          onChange={(e) => setStatutFiltre(e.target.value)}
          className="text-sm border border-[var(--color-border)] rounded-lg px-2.5 py-2"
        >
          <option value="toutes">Tous statuts</option>
          {STATUTS_FILTRABLES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}
      {!personnes && !erreur && <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>}

      {personnes && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                <th className="py-2 px-3 border-b border-[var(--color-border)]">N° compte</th>
                <th className="py-2 px-3 border-b border-[var(--color-border)]">Nom</th>
                <th className="py-2 px-3 border-b border-[var(--color-border)]">Rôle</th>
                <th className="py-2 px-3 border-b border-[var(--color-border)]">Âge</th>
                <th className="py-2 px-3 border-b border-[var(--color-border)]">Pays</th>
                <th className="py-2 px-3 border-b border-[var(--color-border)]">Statut</th>
                <th className="py-2 px-3 border-b border-[var(--color-border)]">Téléphone(s)</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                let dernierCompte: number | null = null;
                let indexGroupe = -1;
                return filtrees.map((p, i) => {
                  if (p.compteNumero !== dernierCompte) {
                    indexGroupe++;
                    dernierCompte = p.compteNumero;
                  }
                  const couleur = PALETTE_COMPTES[indexGroupe % PALETTE_COMPTES.length]!;
                  return (
                    <tr key={i} style={{ borderLeft: `3px solid ${couleur.bordure}`, backgroundColor: couleur.fond }}>
                      <td className="py-2 px-3 border-b border-[var(--color-border)] font-mono text-sm text-[var(--color-text-muted)]">{p.compteNumero}</td>
                      <td className="py-2 px-3 border-b border-[var(--color-border)] text-sm font-semibold">
                        {p.nom} {p.prenom}
                      </td>
                      <td className="py-2 px-3 border-b border-[var(--color-border)] text-sm">{p.role}</td>
                      <td className="py-2 px-3 border-b border-[var(--color-border)] text-sm">
                        {p.age ?? "—"} {p.trancheAge ? <span className="text-[var(--color-text-muted)]">({p.trancheAge})</span> : null}
                      </td>
                      <td className="py-2 px-3 border-b border-[var(--color-border)] text-sm">{p.pays ?? "—"}</td>
                      <td className="py-2 px-3 border-b border-[var(--color-border)]">
                        <Badge statut={badgeStatut(p.statut)}>{p.statut}</Badge>
                      </td>
                      <td className="py-2 px-3 border-b border-[var(--color-border)] text-sm">
                        {telephonesDe(p).length > 0 ? (
                          telephonesDe(p).map((t, idx) => <div key={idx}>{t}</div>)
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  );
                });
              })()}
            </tbody>
          </table>
          {filtrees.length === 0 && <div className="text-sm text-[var(--color-text-muted)] p-6 text-center">Aucune personne ne correspond.</div>}
        </div>
      )}
    </div>
  );
}
