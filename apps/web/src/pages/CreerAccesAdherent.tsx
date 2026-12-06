import { useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../lib/api";

export function CreerAccesAdherent({ onConnecte }: { onConnecte: () => void }) {
  const [numero, setNumero] = useState("");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [erreurBloquante, setErreurBloquante] = useState(false);
  const [succes, setSucces] = useState(false);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (!numero.trim() || !nom.trim() || !email.trim()) return;
    setEnCours(true);
    setErreur(null);
    setErreurBloquante(false);
    try {
      const reponse = await api<{ connecteDirectement?: boolean }>("/membre/creer-acces", {
        method: "POST",
        body: JSON.stringify({ numero, nom, email }),
      });
      if (reponse.connecteDirectement) {
        onConnecte();
        return;
      }
      setSucces(true);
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

        {succes ? (
          <div className="bg-[var(--color-success-bg)] border border-[var(--color-success)] rounded-2xl p-4.5 flex flex-col gap-2 text-center">
            <div className="font-extrabold text-sm text-[var(--color-success)]">Accès activé</div>
            <p className="m-0 text-[13px] text-[var(--color-text-muted)]">
              Un lien de connexion a été envoyé à <strong>{email}</strong>. Ouvrez-le pour accéder à votre espace
              adhérent.
            </p>
            <button
              onClick={() => {
                setSucces(false);
                setNumero("");
                setNom("");
                setEmail("");
              }}
              className="mt-1.5 bg-transparent border-none text-[var(--color-primary)] text-[13px] font-bold cursor-pointer"
            >
              Utiliser une autre adresse
            </button>
          </div>
        ) : (
          <form onSubmit={envoyer} className="flex flex-col gap-3.5">
            <label className="flex flex-col gap-1.5 text-[13px] font-bold">
              N° de compte
              <input
                value={numero}
                onChange={(e) => setNumero(e.target.value)}
                placeholder="ex. 200101"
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
              Adresse e-mail à utiliser pour vous connecter
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="adresse@exemple.fr"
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
        )}
      </div>
    </div>
  );
}
