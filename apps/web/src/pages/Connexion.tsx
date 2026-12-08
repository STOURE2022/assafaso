import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthLayout } from "../components/auth/AuthLayout";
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
    <AuthLayout segments={[{ label: "Équipe", active: true, onClick: () => {} }, { label: "Adhérent", active: false, onClick: () => navigate("/espace-adherent/connexion") }]}>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <h2 className="auth-h2" style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>
            Connexion
          </h2>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: "#4F6058" }}>
            Administrateur, trésorier, secrétaire ou comptable : connectez-vous avec votre e-mail professionnel.
          </p>
        </div>

        {etape === 1 ? (
          <form onSubmit={demanderCode} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div>
              <label className="auth-label" htmlFor="email">
                Adresse e-mail
              </label>
              <input
                id="email"
                className="auth-fld"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="prenom.nom@asofaso.org"
              />
              {erreur && <div style={{ marginTop: 6, fontSize: 13, color: "#B3261E" }}>{erreur}</div>}
            </div>
            <button type="submit" className="auth-btn" disabled={enCours}>
              {enCours ? "Connexion…" : "Continuer"}
            </button>
          </form>
        ) : (
          <form onSubmit={verifierCode} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ fontSize: 13, color: "#4F6058", background: "#F4F6F4", borderRadius: 10, padding: "10px 12px" }}>
              Un code à 6 chiffres a été envoyé. Il reste valable 10 minutes.
            </div>
            <div>
              <label className="auth-label" htmlFor="code">
                Code reçu
              </label>
              <input
                id="code"
                className="auth-fld"
                inputMode="numeric"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="••••••"
                style={{ textAlign: "center", fontSize: 20, letterSpacing: "0.3em" }}
              />
              {erreur && <div style={{ marginTop: 6, fontSize: 13, color: "#B3261E" }}>{erreur}</div>}
            </div>
            <button type="submit" className="auth-btn" disabled={enCours}>
              {enCours ? "Vérification…" : "Se connecter"}
            </button>
            <button type="button" onClick={() => setEtape(1)} className="auth-lnk" style={{ textDecoration: "none", color: "#4F6058", textAlign: "center" }}>
              ← Changer d'adresse e-mail
            </button>
          </form>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 6, paddingTop: 16, borderTop: "1px solid #E3E8E4", fontSize: 14, lineHeight: 1.5, color: "#4F6058" }}>
          Pas encore de compte ? Contactez le trésorier de l'association.
        </div>
      </div>
    </AuthLayout>
  );
}
