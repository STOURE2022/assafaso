import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";
import type { Utilisateur } from "../hooks/useSession";

type Statut = "Eligible" | "NonEligible" | "SursisAccorde" | "Regularisee" | "Exclue";

interface LigneDependant {
  id: number;
  nom: string;
  prenom: string;
  dateNaissance: string;
  compteNumero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  statutEligibiliteDependant: Statut;
  derniereAlerteEligibilite: string;
  sursisJusquau: string | null;
  sursisUtilise: boolean;
  dateLimite: string;
  joursAvantLimite: number;
  sursisExpire: boolean;
}

function badgeEtat(l: LigneDependant): { texte: string; statut: "succes" | "attention" | "danger" | "neutre" } {
  if (l.statutEligibiliteDependant === "SursisAccorde") {
    return l.sursisExpire
      ? { texte: `Sursis expiré le ${new Date(l.sursisJusquau!).toLocaleDateString("fr-FR")} — décision requise`, statut: "danger" }
      : { texte: `En sursis jusqu'au ${new Date(l.sursisJusquau!).toLocaleDateString("fr-FR")}`, statut: "attention" };
  }
  if (l.statutEligibiliteDependant === "NonEligible") return { texte: "Non éligible — décision requise", statut: "danger" };
  if (l.derniereAlerteEligibilite === "Alerte3Mois") return { texte: `21 ans dans ${l.joursAvantLimite} jour(s)`, statut: "attention" };
  return { texte: `21 ans dans ${l.joursAvantLimite} jour(s)`, statut: "neutre" };
}

interface LigneAClassifier {
  id: number;
  nom: string;
  prenom: string;
  dateNaissance: string;
  compteNumero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  ageAnsRevolus: number;
}

export function DependantsEligibilite({ utilisateur }: { utilisateur: Utilisateur }) {
  const peutDecider = utilisateur.role === "Administrateur" || utilisateur.role === "Tresorier";
  const [resultats, setResultats] = useState<LigneDependant[] | null>(null);
  const [aClassifier, setAClassifier] = useState<LigneAClassifier[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState<number | null>(null);
  const [motifExclusion, setMotifExclusion] = useState<Record<number, string>>({});
  const [exclusionOuverte, setExclusionOuverte] = useState<number | null>(null);

  function charger() {
    api<{ resultats: LigneDependant[]; aClassifier: LigneAClassifier[] }>("/dependants/a-traiter")
      .then((d) => {
        setResultats(d.resultats);
        setAClassifier(d.aClassifier);
      })
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(charger, []);

  async function accorderSursis(id: number) {
    setEnCours(id);
    setErreur(null);
    try {
      await api(`/dependants/${id}/sursis`, { method: "POST" });
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur.");
    } finally {
      setEnCours(null);
    }
  }

  async function annulerSursis(id: number) {
    if (!confirm("Annuler ce sursis ? Le dossier repassera en « non éligible, décision requise ».")) return;
    setEnCours(id);
    setErreur(null);
    try {
      await api(`/dependants/${id}/annuler-sursis`, { method: "POST" });
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur.");
    } finally {
      setEnCours(null);
    }
  }

  async function regulariser(id: number) {
    setEnCours(id);
    setErreur(null);
    try {
      await api(`/dependants/${id}/regulariser`, { method: "POST" });
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur.");
    } finally {
      setEnCours(null);
    }
  }

  async function exclure(id: number) {
    setEnCours(id);
    setErreur(null);
    try {
      await api(`/dependants/${id}/exclure`, { method: "POST", body: JSON.stringify({ motif: motifExclusion[id] ?? "" }) });
      setExclusionOuverte(null);
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur.");
    } finally {
      setEnCours(null);
    }
  }

  const enDecision = resultats?.filter((l) => l.statutEligibiliteDependant === "NonEligible" || l.sursisExpire).length ?? 0;

  return (
    <div className="max-w-4xl flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold m-0">Éligibilité des personnes à charge</h1>
        <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-[620px]">
          Une personne à charge n'est plus éligible comme telle à 21 ans. Alertes automatiques 6 mois puis 3 mois
          avant (personnel et compte parent), puis à 21 ans : décision à prendre ici (sursis de 6 mois une seule
          fois, régularisation en compte individuel, ou exclusion).
        </p>
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}

      {resultats && resultats.length > 0 && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl px-5 py-3.5">
          <div className="text-xs font-bold text-[var(--color-text-muted)]">Décision requise</div>
          <div className="text-xl font-extrabold mt-0.5">{enDecision}</div>
        </div>
      )}

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Personne</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Compte</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">21 ans le</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">État</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]"></th>
            </tr>
          </thead>
          <tbody>
            {resultats?.map((l) => {
              const b = badgeEtat(l);
              const enAttenteDecision = l.statutEligibiliteDependant === "NonEligible" || l.sursisExpire;
              const sursisActif = l.statutEligibiliteDependant === "SursisAccorde" && !l.sursisExpire;
              return (
                <tr key={l.id}>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] font-semibold">
                    {l.prenom} {l.nom}
                  </td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)]">
                    <Link to={`/comptes/${l.compteNumero}`} className="text-[var(--color-primary)] no-underline">
                      N° {l.compteNumero} — {l.nomPayeur} {l.prenomsPayeur}
                    </Link>
                  </td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                    {new Date(l.dateLimite).toLocaleDateString("fr-FR")}
                  </td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)]">
                    <Badge statut={b.statut}>{b.texte}</Badge>
                  </td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-right">
                    {peutDecider && sursisActif && (
                      <button
                        onClick={() => annulerSursis(l.id)}
                        disabled={enCours === l.id}
                        className="text-xs font-bold text-[var(--color-danger)] bg-transparent border-none cursor-pointer px-2"
                      >
                        Annuler le sursis
                      </button>
                    )}
                    {peutDecider && enAttenteDecision && exclusionOuverte !== l.id && (
                      <div className="flex gap-1.5 justify-end flex-wrap">
                        {!l.sursisUtilise && (
                          <Button variante="secondaire" onClick={() => accorderSursis(l.id)} disabled={enCours === l.id}>
                            + 6 mois
                          </Button>
                        )}
                        <Button variante="secondaire" onClick={() => regulariser(l.id)} disabled={enCours === l.id}>
                          Régulariser
                        </Button>
                        <button
                          onClick={() => setExclusionOuverte(l.id)}
                          disabled={enCours === l.id}
                          className="text-xs font-bold text-[var(--color-danger)] bg-transparent border-none cursor-pointer px-2"
                        >
                          Exclure
                        </button>
                      </div>
                    )}
                    {peutDecider && exclusionOuverte === l.id && (
                      <div className="flex items-center gap-1.5 justify-end flex-wrap">
                        <input
                          value={motifExclusion[l.id] ?? ""}
                          onChange={(e) => setMotifExclusion((m) => ({ ...m, [l.id]: e.target.value }))}
                          placeholder="Motif (facultatif)"
                          className="px-2 py-1.5 rounded-lg border border-[var(--color-border)] text-xs w-40"
                        />
                        <button
                          onClick={() => setExclusionOuverte(null)}
                          className="text-xs font-bold text-[var(--color-text-muted)] bg-transparent border-none cursor-pointer"
                        >
                          Annuler
                        </button>
                        <Button variante="danger" onClick={() => exclure(l.id)} disabled={enCours === l.id}>
                          Confirmer l'exclusion
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {resultats && resultats.length === 0 && (
          <div className="text-sm text-[var(--color-text-muted)] text-center py-6">Aucun dossier à traiter pour l'instant.</div>
        )}
        {!resultats && !erreur && <div className="text-sm text-[var(--color-text-muted)] text-center py-6">Chargement…</div>}
      </div>

      {aClassifier.length > 0 && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-x-auto">
          <div className="px-5 pt-4">
            <h2 className="text-base font-extrabold m-0">À reclasser ({aClassifier.length})</h2>
            <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-[620px]">
              Personnes à charge de 20 à 22 ans sans lien de parenté renseigné (conjoint, enfant, parent...) — la
              règle des 21 ans ne s'applique qu'aux enfants, impossible de le savoir tant qu'elles ne sont pas
              reclassées depuis leur fiche compte.
            </p>
          </div>
          <table className="w-full border-collapse text-sm mt-3">
            <thead>
              <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                <th className="py-2 px-3 border-b border-[var(--color-border)]">Personne</th>
                <th className="py-2 px-3 border-b border-[var(--color-border)]">Âge</th>
                <th className="py-2 px-3 border-b border-[var(--color-border)]">Compte</th>
              </tr>
            </thead>
            <tbody>
              {aClassifier.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] font-semibold">
                    {l.prenom} {l.nom}
                  </td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                    {l.ageAnsRevolus} ans
                  </td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)]">
                    <Link to={`/comptes/${l.compteNumero}`} className="text-[var(--color-primary)] no-underline">
                      N° {l.compteNumero} — {l.nomPayeur} {l.prenomsPayeur}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
