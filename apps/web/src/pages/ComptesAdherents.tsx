import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";

interface LigneCompte {
  numero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  formule: "Famille" | "Individuel";
  telephone: string | null;
  accesActif: boolean;
}

interface ReponseListe {
  total: number;
  resultats: LigneCompte[];
}

export function ComptesAdherents() {
  const [comptes, setComptes] = useState<LigneCompte[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [recherche, setRecherche] = useState("");
  const [filtre, setFiltre] = useState<"tous" | "actifs" | "inactifs">("tous");
  const [enCours, setEnCours] = useState<number | null>(null);
  const [motDePasseGenere, setMotDePasseGenere] = useState<{ numero: number; motDePasse: string } | null>(null);

  async function charger() {
    try {
      const donnees = await api<ReponseListe>(`/comptes?taille=100`);
      setComptes(donnees.resultats);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de chargement.");
    }
  }

  useEffect(() => {
    charger();
  }, []);

  async function activerOuReinitialiser(numero: number) {
    setEnCours(numero);
    setErreur(null);
    try {
      const reponse = await api<{ motDePasseTemporaire: string }>(`/comptes/${numero}/reinitialiser-mot-de-passe`, { method: "POST" });
      setMotDePasseGenere({ numero, motDePasse: reponse.motDePasseTemporaire });
      setComptes((prev) => prev && prev.map((c) => (c.numero === numero ? { ...c, accesActif: true } : c)));
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de l'activation.");
    } finally {
      setEnCours(null);
    }
  }

  const nbTotal = comptes?.length ?? 0;
  const nbActives = comptes?.filter((c) => c.accesActif).length ?? 0;
  const nbInactives = nbTotal - nbActives;

  const lignes = (comptes ?? [])
    .filter((c) => filtre === "tous" || (filtre === "actifs" ? c.accesActif : !c.accesActif))
    .filter((c) => {
      const r = recherche.trim().toLowerCase();
      if (!r) return true;
      return String(c.numero).includes(r) || c.nomPayeur.toLowerCase().includes(r) || c.prenomsPayeur.toLowerCase().includes(r);
    });

  return (
    <div className="max-w-5xl flex flex-col gap-5">
      <div className="flex justify-between items-start gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold m-0">Comptes adhérents — accès</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-[560px]">
            Connexion de l'espace adhérent par N° de compte + mot de passe. Activez l'accès d'un compte pour générer un
            mot de passe temporaire à communiquer à l'adhérent (de vive voix ou par SMS/WhatsApp) — il ne sera plus
            jamais affiché ensuite. L'adhérent peut aussi créer son accès lui-même depuis la page de connexion.
          </p>
        </div>
        <Link to="/comptes" className="text-sm font-semibold self-center">
          ← Retour aux comptes
        </Link>
      </div>

      {motDePasseGenere && (
        <div className="bg-[var(--color-success-bg)] border border-[var(--color-success)] rounded-2xl px-5 py-4 flex justify-between items-center gap-3 flex-wrap">
          <div className="text-sm">
            Mot de passe temporaire pour le compte <strong className="font-mono">{motDePasseGenere.numero}</strong> :{" "}
            <strong className="font-mono text-base tracking-wider">{motDePasseGenere.motDePasse}</strong>
            <div className="text-xs text-[var(--color-text-muted)] mt-1">
              Communiquez-le maintenant à l'adhérent — il ne sera plus affiché après fermeture de ce message.
            </div>
          </div>
          <button
            onClick={() => setMotDePasseGenere(null)}
            className="text-xs font-bold bg-transparent border-none cursor-pointer text-[var(--color-success)]"
          >
            Fermer
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-start gap-3">
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl px-5 py-3.5">
          <div className="text-xs font-bold text-[var(--color-text-muted)]">Accès activés</div>
          <div className="text-xl font-extrabold mt-0.5">
            {nbActives} <span className="text-sm font-semibold text-[var(--color-text-muted)]">/ {nbTotal}</span>
          </div>
        </div>
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4 flex flex-col gap-4">
        <div className="flex flex-wrap gap-2.5 items-center">
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher un compte, un nom…"
            className="flex-[999_1_280px] min-w-0 px-3.5 py-2.5 rounded-[10px] border border-[var(--color-border)] text-sm"
          />
          <select
            value={filtre}
            onChange={(e) => setFiltre(e.target.value as "tous" | "actifs" | "inactifs")}
            className="px-3.5 py-2.5 rounded-[10px] border border-[var(--color-border)] bg-white text-sm"
          >
            <option value="tous">Tous</option>
            <option value="actifs">Accès activé</option>
            <option value="inactifs">Accès non activé</option>
          </select>
        </div>

        {!comptes && !erreur && <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>}

        {comptes && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                  <th className="py-2.5 px-3 border-b border-[var(--color-border)]">N° compte</th>
                  <th className="py-2.5 px-3 border-b border-[var(--color-border)]">Titulaire</th>
                  <th className="py-2.5 px-3 border-b border-[var(--color-border)]">Formule</th>
                  <th className="py-2.5 px-3 border-b border-[var(--color-border)]">Accès</th>
                  <th className="py-2.5 px-3 border-b border-[var(--color-border)]"></th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((c) => (
                  <tr key={c.numero}>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)] font-mono text-sm">{c.numero}</td>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm font-semibold">
                      {c.nomPayeur} {c.prenomsPayeur}
                    </td>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm text-[var(--color-text-muted)]">{c.formule}</td>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm">
                      <span className={c.accesActif ? "font-semibold" : "italic text-[var(--color-text-muted)]"}>
                        {c.accesActif ? "Activé" : "Non activé"}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-right">
                      <Button variante="secondaire" onClick={() => activerOuReinitialiser(c.numero)} disabled={enCours === c.numero}>
                        {enCours === c.numero ? "…" : c.accesActif ? "Réinitialiser le mot de passe" : "Activer l'accès"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {lignes.length === 0 && (
              <div className="text-sm text-[var(--color-text-muted)] text-center py-6">Aucun compte ne correspond à ces filtres.</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
