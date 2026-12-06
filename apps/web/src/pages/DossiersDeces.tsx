import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { api, ApiError } from "../lib/api";

interface LigneDossier {
  id: number;
  statut: string;
  obseques: string | null;
  creeLe: string;
  compteNumero: number;
  personneNom: string;
  personnePrenom: string;
  personneRole: string;
  dateDeces: string | null;
  compteNomPayeur: string;
  compteStatut: string;
}

function badgeStatut(statut: string): "attention" | "succes" | "neutre" {
  if (statut === "Clôturé") return "succes";
  if (statut === "Ouvert") return "attention";
  return "neutre";
}

export function DossiersDeces() {
  const [searchParams] = useSearchParams();
  const [resultats, setResultats] = useState<LigneDossier[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [recherche, setRecherche] = useState(searchParams.get("compte") ?? "");
  const [filtreStatut, setFiltreStatut] = useState("tous");

  useEffect(() => {
    api<{ resultats: LigneDossier[] }>("/dossiers-deces")
      .then((d) => setResultats(d.resultats))
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }, []);

  const filtres = (resultats ?? []).filter((d) => {
    if (filtreStatut !== "tous" && d.statut !== filtreStatut) return false;
    if (!recherche) return true;
    const terme = recherche.toLowerCase();
    return (
      `${d.personneNom} ${d.personnePrenom}`.toLowerCase().includes(terme) ||
      String(d.compteNumero).includes(terme) ||
      d.compteNomPayeur.toLowerCase().includes(terme)
    );
  });

  return (
    <div className="max-w-4xl flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold m-0">Dossiers de décès</h1>
        <p className="text-sm text-[var(--color-text-muted)] mt-1.5 max-w-xl">
          Suivi des décès signalés jusqu'à la clôture du dossier et, le cas échéant, du compte.
        </p>
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-4">
        <div className="flex gap-2.5 flex-wrap items-center">
          <input
            aria-label="Rechercher un dossier"
            placeholder="Rechercher une personne, un N° de compte…"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            className="flex-1 min-w-[260px] px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
          />
          <select
            aria-label="Filtrer par statut"
            value={filtreStatut}
            onChange={(e) => setFiltreStatut(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
          >
            <option value="tous">Tous les statuts</option>
            <option value="Ouvert">Ouvert</option>
            <option value="En cours">En cours</option>
            <option value="Clôturé">Clôturé</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Personne</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Compte lié</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Date de décès</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Obsèques / rapatriement</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Statut</th>
                <th className="py-1.5 border-b border-[var(--color-border)]"></th>
              </tr>
            </thead>
            <tbody>
              {filtres.map((d) => (
                <tr key={d.id}>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)] font-semibold">
                    {d.personneNom} {d.personnePrenom}
                  </td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)] font-mono">N° {d.compteNumero}</td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">
                    {d.dateDeces ? new Date(d.dateDeces).toLocaleDateString("fr-FR") : "—"}
                  </td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                    {d.obseques || "—"}
                  </td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">
                    <Badge statut={badgeStatut(d.statut)}>{d.statut}</Badge>
                  </td>
                  <td className="py-1.5 border-b border-[var(--color-border)] text-right">
                    <Link to={`/dossiers-deces/${d.id}`} className="text-xs font-bold text-[var(--color-primary)] no-underline">
                      Ouvrir →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {resultats && filtres.length === 0 && (
            <div className="py-6 text-center text-sm text-[var(--color-text-muted)]">Aucun dossier ne correspond à ce filtre.</div>
          )}
          {!resultats && !erreur && <div className="py-6 text-center text-sm text-[var(--color-text-muted)]">Chargement…</div>}
        </div>
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 text-xs text-[var(--color-text-muted)]">
        Un dossier est créé automatiquement dès qu'un décès est signalé (depuis la fiche d'un compte, ou détecté à
        l'import). La clôture du compte lié reste une action séparée et volontaire.
      </div>
    </div>
  );
}
