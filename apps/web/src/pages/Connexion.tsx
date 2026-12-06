import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { api } from "../lib/api";

export function Connexion({ onConnecte }: { onConnecte: () => void }) {
  const navigate = useNavigate();
  const [etape, setEtape] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  async function demanderCode(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    setEnCours(true);
    try {
      const reponse = await api<{ connecteDirectement?: boolean }>("/auth/demander-code", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      if (reponse.connecteDirectement) {
        onConnecte();
        navigate("/");
        return;
      }
      setEtape(2);
    } catch {
      setErreur("Impossible d'envoyer le code pour le moment.");
    } finally {
      setEnCours(false);
    }
  }

  async function verifierCode(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    setEnCours(true);
    try {
      await api("/auth/verifier-code", { method: "POST", body: JSON.stringify({ email, code }) });
      onConnecte();
      navigate("/");
    } catch {
      setErreur("Code invalide ou expiré.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <div className="w-full max-w-md flex flex-col gap-6">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[var(--color-primary)] text-white flex items-center justify-center font-extrabold">A</div>
          <div className="font-extrabold text-lg">ASOFASO</div>
        </div>

        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-8 flex flex-col gap-5">
          <div>
            <h1 className="m-0 text-xl font-extrabold">Connexion</h1>
            <p className="mt-1.5 text-sm text-[var(--color-text-muted)]">
              Administrateur, trésorier, secrétaire ou comptable : connectez-vous avec votre e-mail professionnel.
            </p>
          </div>

          {etape === 1 ? (
            <form onSubmit={demanderCode} className="flex flex-col gap-3.5">
              <Input
                label="Adresse e-mail"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="prenom.nom@asofaso.org"
                erreur={erreur ?? undefined}
              />
              <Button type="submit" disabled={enCours}>
                {enCours ? "Connexion…" : "Continuer"}
              </Button>
            </form>
          ) : (
            <form onSubmit={verifierCode} className="flex flex-col gap-3.5">
              <div className="text-xs text-[var(--color-text-muted)] bg-[var(--color-surface-2)] rounded-lg px-3 py-2.5">
                Un code à 6 chiffres a été envoyé. Il reste valable 10 minutes.
              </div>
              <Input
                label="Code reçu"
                inputMode="numeric"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="••••••"
                className="text-center text-xl tracking-[0.3em]"
                erreur={erreur ?? undefined}
              />
              <Button type="submit" disabled={enCours}>
                {enCours ? "Vérification…" : "Se connecter"}
              </Button>
              <button
                type="button"
                onClick={() => setEtape(1)}
                className="bg-transparent border-none text-[var(--color-text-muted)] text-xs cursor-pointer"
              >
                ← Changer d'adresse e-mail
              </button>
            </form>
          )}

          <div className="border-t border-[var(--color-border)] pt-4 text-xs text-[var(--color-text-muted)] flex flex-col gap-1.5">
            <div>Pas encore de compte ? Contactez le trésorier de l'association.</div>
            <div>
              Vous êtes adhérent ?{" "}
              <Link to="/espace-adherent/connexion" className="font-bold text-[var(--color-primary)]">
                Accéder à l'espace adhérent
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
