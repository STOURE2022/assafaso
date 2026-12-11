import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";
import type { Utilisateur } from "../hooks/useSession";

type NiveauAlerte = "Aucune" | "Alerte6Mois" | "Alerte3Mois" | "AgeAtteint";

interface LigneCouple {
  id: number;
  nom: string;
  prenom: string;
  role: "Titulaire" | "Personne à charge";
  lienParente: string | null;
  dateNaissance: string;
  compteNumero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  derniereAlerteAgeLimiteFamille: NiveauAlerte;
  dateLimite: string;
  joursAvantLimite: number;
}

function badgeEtat(l: LigneCouple): { texte: string; statut: "succes" | "attention" | "danger" | "neutre" } {
  if (l.derniereAlerteAgeLimiteFamille === "AgeAtteint") {
    return { texte: `Âge limite atteint le ${new Date(l.dateLimite).toLocaleDateString("fr-FR")}`, statut: "danger" };
  }
  if (l.derniereAlerteAgeLimiteFamille === "Alerte3Mois") {
    return { texte: `Âge limite dans ${l.joursAvantLimite} jour(s)`, statut: "attention" };
  }
  return { texte: `Âge limite dans ${l.joursAvantLimite} jour(s)`, statut: "neutre" };
}

export function AgeLimiteFamille({ utilisateur }: { utilisateur: Utilisateur }) {
  const peutScinder = utilisateur.role === "Administrateur" || utilisateur.role === "Tresorier";
  const [resultats, setResultats] = useState<LigneCouple[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState<number | null>(null);
  const [scissionOuverte, setScissionOuverte] = useState<number | null>(null);
  const [nouveauNumero, setNouveauNumero] = useState<Record<number, string>>({});

  function charger() {
    api<{ resultats: LigneCouple[] }>("/age-limite-famille/a-traiter")
      .then((d) => setResultats(d.resultats))
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(charger, []);

  async function scinder(id: number) {
    const numero = Number(nouveauNumero[id]);
    if (!Number.isInteger(numero) || numero < 100000 || numero > 999999) {
      setErreur("Le nouveau N° adhérent doit comporter 6 chiffres.");
      return;
    }
    setEnCours(id);
    setErreur(null);
    try {
      await api(`/age-limite-famille/${id}/scinder`, { method: "POST", body: JSON.stringify({ nouveauNumero: numero }) });
      setScissionOuverte(null);
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur.");
    } finally {
      setEnCours(null);
    }
  }

  return (
    <div className="max-w-4xl flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold m-0">Âge limite famille</h1>
        <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-[620px]">
          Quand le titulaire ou le conjoint d'un compte Famille atteint ou approche l'âge limite configuré, le
          personnel et l'adhérent sont alertés (6 mois, puis 3 mois avant, puis à l'âge atteint). L'administrateur
          peut ensuite scinder le compte : la personne choisie reçoit un nouveau N° adhérent, en formule
          Individuel, dispensée de frais d'adhésion (seules les cotisations à venir restent dues).
        </p>
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Personne</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Rôle</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Compte</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">État</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]"></th>
            </tr>
          </thead>
          <tbody>
            {resultats?.map((l) => {
              const b = badgeEtat(l);
              return (
                <tr key={l.id}>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] font-semibold">
                    {l.prenom} {l.nom}
                  </td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                    {l.role === "Titulaire" ? "Titulaire" : "Conjoint"}
                  </td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)]">
                    <Link to={`/comptes/${l.compteNumero}`} className="text-[var(--color-primary)] no-underline">
                      N° {l.compteNumero} — {l.nomPayeur} {l.prenomsPayeur}
                    </Link>
                  </td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)]">
                    <Badge statut={b.statut}>{b.texte}</Badge>
                  </td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-right">
                    {peutScinder && scissionOuverte !== l.id && (
                      <Button variante="secondaire" onClick={() => setScissionOuverte(l.id)} disabled={enCours === l.id}>
                        Scinder
                      </Button>
                    )}
                    {peutScinder && scissionOuverte === l.id && (
                      <div className="flex items-center gap-1.5 justify-end flex-wrap">
                        <input
                          value={nouveauNumero[l.id] ?? ""}
                          onChange={(e) => setNouveauNumero((m) => ({ ...m, [l.id]: e.target.value }))}
                          placeholder="Nouveau N° (6 chiffres)"
                          inputMode="numeric"
                          className="px-2 py-1.5 rounded-lg border border-[var(--color-border)] text-xs w-40"
                        />
                        <button
                          onClick={() => setScissionOuverte(null)}
                          className="text-xs font-bold text-[var(--color-text-muted)] bg-transparent border-none cursor-pointer"
                        >
                          Annuler
                        </button>
                        <Button variante="danger" onClick={() => scinder(l.id)} disabled={enCours === l.id}>
                          Confirmer la scission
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
          <div className="text-sm text-[var(--color-text-muted)] text-center py-6">Aucun compte à traiter pour l'instant.</div>
        )}
        {!resultats && !erreur && <div className="text-sm text-[var(--color-text-muted)] text-center py-6">Chargement…</div>}
      </div>
    </div>
  );
}
