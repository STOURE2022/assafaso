import { useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../lib/api";

export function ConnexionAdherent({ onConnecte }: { onConnecte: () => void }) {
  const [numero, setNumero] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (!numero.trim() || !motDePasse) return;
    setEnCours(true);
    setErreur(null);
    try {
      await api("/membre/connexion", { method: "POST", body: JSON.stringify({ numero, motDePasse }) });
      onConnecte();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Une erreur est survenue.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-surface-2)] p-6">
      <div className="w-full max-w-[420px] bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[20px] p-9 flex flex-col gap-5">
        <div className="flex flex-col items-center gap-2.5 text-center">
          <div className="w-11 h-11 rounded-xl bg-[var(--color-primary)] text-white flex items-center justify-center font-extrabold text-xl">A</div>
          <h1 className="m-0 text-lg font-extrabold">Espace adhérent ASOFASO</h1>
          <p className="m-0 text-[13px] text-[var(--color-text-muted)]">Consultez votre cotisation, vos reçus et vos coordonnées.</p>
        </div>

        {erreur && <div className="text-sm text-[var(--color-danger)] text-center">{erreur}</div>}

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
            Mot de passe
            <input
              type="password"
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
              className="px-3.5 py-2.5 rounded-[10px] border border-[var(--color-border)] text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={enCours}
            className="bg-[var(--color-primary)] text-white border-none rounded-[10px] py-3 text-sm font-bold cursor-pointer disabled:opacity-60"
          >
            {enCours ? "Connexion…" : "Me connecter"}
          </button>
          <p className="m-0 text-xs text-[var(--color-text-muted)] text-center">
            Mot de passe oublié ? Contactez le secrétariat pour qu'il vous en redonne un.
          </p>
          <p className="m-0 text-xs text-[var(--color-text-muted)] text-center">
            Pas encore d'accès ?{" "}
            <Link to="/espace-adherent/creer-acces" className="font-bold text-[var(--color-primary)]">
              Créer mon accès
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
