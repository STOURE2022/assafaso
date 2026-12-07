import { useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../lib/api";

const MOT_DE_PASSE_LONGUEUR_MIN = 6;

export function CreerAccesAdherent({ onConnecte }: { onConnecte: () => void }) {
  const [numero, setNumero] = useState("");
  const [nom, setNom] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [erreurBloquante, setErreurBloquante] = useState(false);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    setErreurBloquante(false);

    if (!numero.trim() || !nom.trim() || !motDePasse) return;
    if (motDePasse.length < MOT_DE_PASSE_LONGUEUR_MIN) {
      setErreur(`Le mot de passe doit comporter au moins ${MOT_DE_PASSE_LONGUEUR_MIN} caractères.`);
      return;
    }
    if (motDePasse !== confirmation) {
      setErreur("Les deux mots de passe ne correspondent pas.");
      return;
    }

    setEnCours(true);
    try {
      await api("/membre/creer-acces", { method: "POST", body: JSON.stringify({ numero, nom, motDePasse }) });
      onConnecte();
    } catch (e) {
      if (e instanceof ApiError) {
        setErreur(e.message);
        setErreurBloquante(e.status === 409);
      } else {
        setErreur("Une erreur est survenue.");
      }
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-surface-2)] p-6">
      <div className="w-full max-w-[420px] bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[20px] p-9 flex flex-col gap-5">
        <div className="flex flex-col items-center gap-2.5 text-center">
          <div className="w-11 h-11 rounded-xl bg-[var(--color-primary)] text-white flex items-center justify-center font-extrabold text-xl">A</div>
          <h1 className="m-0 text-lg font-extrabold">Créer mon accès à l'espace adhérent</h1>
          <p className="m-0 text-[13px] text-[var(--color-text-muted)]">
            Renseignez votre numéro de compte et votre nom pour activer votre espace personnel.
          </p>
        </div>

        <form onSubmit={envoyer} className="flex flex-col gap-3.5">
          <label className="flex flex-col gap-1.5 text-[13px] font-bold">
            N° de compte
            <input
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
              placeholder="ex. 200101"
              inputMode="numeric"
              className="px-3.5 py-2.5 rounded-[10px] border border-[var(--color-border)] text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-bold">
            Nom de famille (vérification)
            <input
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              placeholder="ex. DIOP"
              className="px-3.5 py-2.5 rounded-[10px] border border-[var(--color-border)] text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-bold">
            Choisissez un mot de passe
            <input
              type="password"
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
              className="px-3.5 py-2.5 rounded-[10px] border border-[var(--color-border)] text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-bold">
            Confirmez le mot de passe
            <input
              type="password"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              className="px-3.5 py-2.5 rounded-[10px] border border-[var(--color-border)] text-sm"
            />
          </label>

          {erreur && (
            <div className="bg-[var(--color-danger-bg)] text-[var(--color-danger)] rounded-[10px] px-3.5 py-2.5 text-[13px] font-semibold flex flex-col gap-1.5">
              <span>{erreur}</span>
              {erreurBloquante && (
                <Link to="/espace-adherent/connexion" className="font-extrabold underline self-start">
                  Aller à la page de connexion →
                </Link>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={enCours}
            className="bg-[var(--color-primary)] text-white border-none rounded-[10px] py-3 text-sm font-bold cursor-pointer disabled:opacity-60"
          >
            {enCours ? "Activation…" : "Activer mon accès"}
          </button>

          <p className="m-0 text-xs text-[var(--color-text-muted)] text-center">
            Vous avez déjà un accès ?{" "}
            <Link to="/espace-adherent/connexion" className="font-bold text-[var(--color-primary)]">
              Se connecter
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
