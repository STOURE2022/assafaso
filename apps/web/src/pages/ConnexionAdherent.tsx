import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthLayout } from "../components/auth/AuthLayout";
import { api, ApiError } from "../lib/api";

export function ConnexionAdherent({ onConnecte }: { onConnecte: () => void }) {
  const navigate = useNavigate();
  const [numero, setNumero] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [afficherMotDePasse, setAfficherMotDePasse] = useState(false);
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
    <AuthLayout
      segments={[
        { label: "Équipe", active: false, onClick: () => navigate("/connexion") },
        { label: "Adhérent", active: true, onClick: () => {} },
      ]}
    >
      <form onSubmit={envoyer} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <h2 className="auth-h2" style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>
            Espace adhérent
          </h2>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: "#4F6058" }}>
            Consultez votre cotisation, vos reçus et vos coordonnées.
          </p>
        </div>

        {erreur && <div style={{ fontSize: 13, color: "#B3261E" }}>{erreur}</div>}

        <div>
          <label className="auth-label" htmlFor="acc">
            N° de compte
          </label>
          <input
            id="acc"
            className="auth-fld"
            type="text"
            inputMode="numeric"
            autoComplete="username"
            value={numero}
            onChange={(e) => setNumero(e.target.value)}
            placeholder="ex. 200101"
          />
        </div>

        <div>
          <label className="auth-label" htmlFor="pwd">
            Mot de passe
          </label>
          <div style={{ position: "relative" }}>
            <input
              id="pwd"
              className="auth-fld"
              type={afficherMotDePasse ? "text" : "password"}
              autoComplete="current-password"
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
              style={{ paddingRight: 52 }}
            />
            <button
              type="button"
              onClick={() => setAfficherMotDePasse((v) => !v)}
              aria-label="Afficher ou masquer le mot de passe"
              style={{ position: "absolute", right: 2, top: 2, width: 44, height: 44, border: 0, background: "transparent", color: "#4F6058", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </button>
          </div>
        </div>

        <button type="submit" className="auth-btn" disabled={enCours}>
          {enCours ? "Connexion…" : "Me connecter"}
        </button>

        <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingTop: 16, borderTop: "1px solid #E3E8E4", fontSize: 14, lineHeight: 1.5, color: "#4F6058" }}>
          <span>Mot de passe oublié ? Contactez le secrétariat pour qu'il vous en redonne un.</span>
          <span>
            Pas encore d'accès ?{" "}
            <button type="button" className="auth-lnk" onClick={() => navigate("/espace-adherent/creer-acces")}>
              Créer mon accès
            </button>
          </span>
        </div>
      </form>
    </AuthLayout>
  );
}
