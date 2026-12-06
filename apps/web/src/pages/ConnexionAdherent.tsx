import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, ApiError } from "../lib/api";

export function ConnexionAdherent({ onConnecte }: { onConnecte: () => void }) {
  const { jeton } = useParams();
  const [verificationEnCours, setVerificationEnCours] = useState(!!jeton);
  const [identifiant, setIdentifiant] = useState("");
  const [envoye, setEnvoye] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!jeton) return;
    api("/membre/verifier-lien", { method: "POST", body: JSON.stringify({ jeton }) })
      .then(() => onConnecte())
      .catch((e) => {
        setErreur(e instanceof ApiError ? e.message : "Lien invalide ou expiré.");
        setVerificationEnCours(false);
      });
  }, [jeton, onConnecte]);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (!identifiant.trim()) return;
    setEnCours(true);
    setErreur(null);
    try {
      const reponse = await api<{ connecteDirectement?: boolean }>("/membre/demander-lien", {
        method: "POST",
        body: JSON.stringify({ identifiant }),
      });
      if (reponse.connecteDirectement) {
        onConnecte();
        return;
      }
      setEnvoye(true);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Une erreur est survenue.");
    } finally {
      setEnCours(false);
    }
  }

  if (verificationEnCours) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[var(--color-text-muted)]">
        Vérification du lien…
      </div>
    );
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

        {envoye ? (
          <div className="bg-[var(--color-success-bg)] border border-[var(--color-success)] rounded-2xl p-4.5 flex flex-col gap-2 text-center">
            <div className="font-extrabold text-sm text-[var(--color-success)]">Lien envoyé</div>
            <p className="m-0 text-[13px] text-[var(--color-text-muted)]">
              Si {identifiant} correspond à un compte connu, un lien de connexion à usage unique vient d'être envoyé
              par e-mail. Il expire dans 15 minutes.
            </p>
            <button
              onClick={() => {
                setEnvoye(false);
                setIdentifiant("");
              }}
              className="mt-1.5 bg-transparent border-none text-[var(--color-primary)] text-[13px] font-bold cursor-pointer"
            >
              Utiliser un autre identifiant
            </button>
          </div>
        ) : (
          <form onSubmit={envoyer} className="flex flex-col gap-3.5">
            <label className="flex flex-col gap-1.5 text-[13px] font-bold">
              N° de compte ou e-mail
              <input
                value={identifiant}
                onChange={(e) => setIdentifiant(e.target.value)}
                placeholder="ex. 200101 ou vous@exemple.fr"
                className="px-3.5 py-2.5 rounded-[10px] border border-[var(--color-border)] text-sm"
              />
            </label>
            <button
              type="submit"
              disabled={enCours}
              className="bg-[var(--color-primary)] text-white border-none rounded-[10px] py-3 text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              {enCours ? "Envoi…" : "Recevoir mon lien de connexion"}
            </button>
            <p className="m-0 text-xs text-[var(--color-text-muted)] text-center">
              Pas de mot de passe à retenir : un lien à usage unique, valable 15 minutes, vous est envoyé par e-mail.
            </p>
            <p className="m-0 text-xs text-[var(--color-text-muted)] text-center">
              Pas encore d'accès ?{" "}
              <Link to="/espace-adherent/creer-acces" className="font-bold text-[var(--color-primary)]">
                Créer mon accès
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
