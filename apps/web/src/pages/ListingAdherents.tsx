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
  { cle: "dateDeces", titre: "Décès", type: "date" },
  { cle: "obsequesRapatriement", titre: "Obsèques / rapatriement" },
];

function badgeStatut(statut: string): "succes" | "neutre" {
  return statut === "Actif" ? "succes" : "neutre";
}

export function ListingAdherents() {
  const navigate = useNavigate();
  const [personnes, setPersonnes] = useState<Personne[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [recherche, setRecherche] = useState("");
  const [trancheFiltre, setTrancheFiltre] = useState("toutes");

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
      return true;
    });
  }, [personnes, recherche, trancheFiltre]);

  async function exporter(format: "csv" | "excel") {
    const options = {
      nomFichier: `listing-adherents.${format === "csv" ? "csv" : "xlsx"}`,
      titre: "Listing des adhérents",
      colonnes: COLONNES,
      lignes: filtrees as unknown as Record<string, unknown>[],
      typeAudit: "listing_adherents",
      filtres: { recherche, trancheFiltre },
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
              </tr>
            </thead>
            <tbody>
              {filtrees.map((p, i) => (
                <tr key={i}>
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
                </tr>
              ))}
            </tbody>
          </table>
          {filtrees.length === 0 && <div className="text-sm text-[var(--color-text-muted)] p-6 text-center">Aucune personne ne correspond.</div>}
        </div>
      )}
    </div>
  );
}
