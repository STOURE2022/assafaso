import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";
import type { Utilisateur } from "../hooks/useSession";

interface LigneRecuAnnuel {
  numero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  statutCompte: string;
  statut: string;
  statutLabel: string;
  aJour: boolean;
  nbMoisPayesAnnee: number;
  montantAnnee: number;
  recuAnnuel: { id: number; numero: string; montant: number; genereLe: string } | null;
}

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

const ANNEE_COURANTE = new Date().getFullYear();
// Large marge arrière (génération manuelle exceptionnelle des reçus annuels
// des années passées, depuis la création de l'association) : sans effet pour
// les années antérieures à l'existence d'un compte, qui n'auront simplement
// aucun compte éligible à générer.
const ANNEES_SELECTIONNABLES = Array.from({ length: 18 }, (_, i) => ANNEE_COURANTE + 1 - i);

export function RecusAnnuels({ utilisateur }: { utilisateur: Utilisateur }) {
  const [annee, setAnnee] = useState(ANNEE_COURANTE);
  const [recherche, setRecherche] = useState("");
  const [statutFiltre, setStatutFiltre] = useState("tous");
  const [resultats, setResultats] = useState<LigneRecuAnnuel[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState<number | "tous" | null>(null);

  const peutEcrire = utilisateur.role === "Administrateur" || utilisateur.role === "Tresorier";

  function rafraichir() {
    const params = new URLSearchParams({ annee: String(annee) });
    if (recherche) params.set("recherche", recherche);
    if (statutFiltre !== "tous") params.set("statut", statutFiltre);
    api<{ resultats: LigneRecuAnnuel[] }>(`/recus-annuels?${params.toString()}`)
      .then((d) => setResultats(d.resultats))
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(() => {
    const identifiant = setTimeout(rafraichir, recherche ? 200 : 0);
    return () => clearTimeout(identifiant);
  }, [annee, recherche, statutFiltre]);

  async function genererPour(compteNumero: number) {
    setEnCours(compteNumero);
    try {
      await api("/recus-annuels/generer", { method: "POST", body: JSON.stringify({ annee, compteNumeros: [compteNumero] }) });
      rafraichir();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de la génération.");
    } finally {
      setEnCours(null);
    }
  }

  async function genererPourTousAJour() {
    setEnCours("tous");
    try {
      await api<{ genere: number }>("/recus-annuels/generer", { method: "POST", body: JSON.stringify({ annee, tousAJour: true }) });
      rafraichir();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de la génération.");
    } finally {
      setEnCours(null);
    }
  }

  const nbAJourSansRecu = resultats?.filter((r) => r.aJour && !r.recuAnnuel).length ?? 0;

  return (
    <div className="max-w-5xl flex flex-col gap-5">
      <div className="flex justify-between items-start gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold m-0">Reçus annuels de cotisations</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            {resultats?.filter((r) => r.recuAnnuel).length ?? "…"} généré(s) sur {resultats?.length ?? "…"} compte(s) pour {annee}.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <Link to="/recus" className="text-sm font-bold no-underline text-[var(--color-primary)]">
            ← Reçus de paiement
          </Link>
        </div>
      </div>

      <div className="bg-[var(--color-warning-bg)] border border-[var(--color-warning)] text-[var(--color-warning)] rounded-xl px-4 py-3.5 text-sm">
        Envoyés automatiquement chaque année aux comptes à jour, à la date configurée dans{" "}
        <Link to="/parametres" className="font-bold underline">
          Paramètres
        </Link>
        . Pour les comptes en retard, générez-les manuellement ici une fois leur situation régularisée.
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-4">
        <div className="flex gap-2.5 flex-wrap items-center justify-between">
          <div className="flex gap-2.5 flex-wrap items-center">
            <input
              aria-label="Rechercher un compte"
              placeholder="N° de compte ou nom…"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              className="min-w-[220px] px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
            />
            <select
              aria-label="Filtrer par statut"
              value={statutFiltre}
              onChange={(e) => setStatutFiltre(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
            >
              <option value="tous">Tous les statuts</option>
              <option value="a_jour">À jour</option>
              <option value="retard">Pas à jour</option>
              <option value="non_genere">Reçu non généré</option>
            </select>
            <select
              aria-label="Année"
              value={annee}
              onChange={(e) => setAnnee(Number(e.target.value))}
              className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
            >
              {ANNEES_SELECTIONNABLES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          {peutEcrire && (
            <Button onClick={genererPourTousAJour} disabled={enCours !== null || nbAJourSansRecu === 0}>
              {enCours === "tous" ? "Génération…" : `Générer pour les comptes à jour sans reçu (${nbAJourSansRecu})`}
            </Button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Compte</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Titulaire</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Statut cotisation</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Payé en {annee}</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Reçu annuel</th>
                <th className="py-1.5 border-b border-[var(--color-border)]"></th>
              </tr>
            </thead>
            <tbody>
              {resultats?.map((r) => (
                <tr key={r.numero}>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)] font-mono">{r.numero}</td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)] font-semibold">
                    {r.nomPayeur} {r.prenomsPayeur}
                  </td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">
                    {r.statutCompte !== "Actif" ? (
                      <Badge statut="neutre">Compte clos</Badge>
                    ) : (
                      <Badge statut={r.aJour ? "succes" : "attention"}>{r.statutLabel}</Badge>
                    )}
                  </td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">
                    {euros(r.montantAnnee)} <span className="text-[var(--color-text-muted)]">({r.nbMoisPayesAnnee} mois)</span>
                  </td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">
                    {r.recuAnnuel ? (
                      <Badge statut="succes">Généré le {new Date(r.recuAnnuel.genereLe).toLocaleDateString("fr-FR")}</Badge>
                    ) : (
                      <Badge statut="neutre">Non généré</Badge>
                    )}
                  </td>
                  <td className="py-1.5 border-b border-[var(--color-border)] text-right">
                    {r.recuAnnuel ? (
                      <a href={`/api/recus/${r.recuAnnuel.id}/pdf`} className="font-bold text-[var(--color-primary)] no-underline text-xs">
                        ⭳ PDF
                      </a>
                    ) : (
                      peutEcrire && (
                        <button
                          onClick={() => genererPour(r.numero)}
                          disabled={enCours !== null}
                          className="font-bold text-[var(--color-primary)] bg-transparent border-none cursor-pointer text-xs disabled:opacity-50"
                        >
                          {enCours === r.numero ? "Génération…" : "Générer"}
                        </button>
                      )
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!resultats && !erreur && <div className="py-6 text-center text-sm text-[var(--color-text-muted)]">Chargement…</div>}
          {resultats && resultats.length === 0 && (
            <div className="py-6 text-center text-sm text-[var(--color-text-muted)]">Aucun compte ne correspond à ce filtre.</div>
          )}
        </div>
      </div>
    </div>
  );
}
