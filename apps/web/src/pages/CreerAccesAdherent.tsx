import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthLayout } from "../components/auth/AuthLayout";
import { api, ApiError } from "../lib/api";

const MOT_DE_PASSE_LONGUEUR_MIN = 6;

export function CreerAccesAdherent({ onConnecte }: { onConnecte: () => void }) {
  const navigate = useNavigate();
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
    <AuthLayout
      segments={[
        { label: "Équipe", active: false, onClick: () => navigate("/connexion") },
        { label: "Adhérent", active: true, onClick: () => {} },
      ]}
    >
      <form onSubmit={envoyer} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <h2 className="auth-h2" style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>
            Créer mon accès
          </h2>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: "#4F6058" }}>
            Renseignez votre numéro de compte et votre nom pour activer votre espace personnel.
          </p>
        </div>

        <div>
          <label className="auth-label" htmlFor="cacc">
            N° de compte
          </label>
          <input id="cacc" className="auth-fld" type="text" inputMode="numeric" value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="ex. 200101" />
        </div>
        <div>
          <label className="auth-label" htmlFor="cnom">
            Nom de famille (vérification)
          </label>
          <input id="cnom" className="auth-fld" type="text" autoComplete="family-name" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Votre nom de famille" />
        </div>
        <div>
          <label className="auth-label" htmlFor="cpwd">
            Choisissez un mot de passe
          </label>
          <input
            id="cpwd"
            className="auth-fld"
            type="password"
            autoComplete="new-password"
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
            placeholder={`${MOT_DE_PASSE_LONGUEUR_MIN} caractères minimum`}
          />
        </div>
        <div>
          <label className="auth-label" htmlFor="cpwd2">
            Confirmez le mot de passe
          </label>
          <input id="cpwd2" className="auth-fld" type="password" autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />
        </div>

        {erreur && (
          <div style={{ background: "#FBEAE8", color: "#B3261E", borderRadius: 10, padding: "10px 14px", fontSize: 13, fontWeight: 600, display: "flex", flexDirection: "column", gap: 6 }}>
            <span>{erreur}</span>
            {erreurBloquante && (
              <button type="button" className="auth-lnk" style={{ color: "#B3261E", alignSelf: "flex-start" }} onClick={() => navigate("/espace-adherent/connexion")}>
                Aller à la page de connexion →
              </button>
            )}
          </div>
        )}

        <button type="submit" className="auth-btn" disabled={enCours}>
          {enCours ? "Activation…" : "Activer mon accès"}
        </button>

        <p style={{ margin: 0, fontSize: 14, color: "#4F6058" }}>
          Vous avez déjà un accès ?{" "}
          <button type="button" className="auth-lnk" onClick={() => navigate("/espace-adherent/connexion")}>
            Se connecter
          </button>
        </p>
      </form>
    </AuthLayout>
  );
}
