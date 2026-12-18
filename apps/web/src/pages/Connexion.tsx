import { useState } from "react";
import { useNavigate } from "react-router-dom";
import qrcode from "qrcode-generator";
import { AuthLayout } from "../components/auth/AuthLayout";
import { api, ApiError } from "../lib/api";

interface ReponseDemarrage {
  ok: boolean;
  connecteDirectement?: boolean;
  inscription?: boolean;
  secret?: string;
  otpauthUrl?: string;
}

export function Connexion({ onConnecte }: { onConnecte: () => void }) {
  const navigate = useNavigate();
  const [etape, setEtape] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [inscription, setInscription] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  async function demarrerConnexion(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    setEnCours(true);
    try {
      const reponse = await api<ReponseDemarrage>("/auth/demarrer-connexion", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      if (reponse.connecteDirectement) {
        onConnecte();
        navigate("/");
        return;
      }
      setInscription(reponse.inscription && reponse.secret && reponse.otpauthUrl ? { secret: reponse.secret, otpauthUrl: reponse.otpauthUrl } : null);
      setEtape(2);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Une erreur est survenue.");
    } finally {
      setEnCours(false);
    }
  }

  async function seConnecter(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    setEnCours(true);
    try {
      await api("/auth/connexion", { method: "POST", body: JSON.stringify({ email, code }) });
      onConnecte();
      navigate("/");
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Code invalide.");
    } finally {
      setEnCours(false);
    }
  }

  let qrCodeDataUrl: string | null = null;
  if (inscription) {
    const qr = qrcode(0, "M");
    qr.addData(inscription.otpauthUrl);
    qr.make();
    qrCodeDataUrl = qr.createDataURL(6, 8);
  }

  return (
    <AuthLayout segments={[{ label: "Équipe", active: true, onClick: () => {} }, { label: "Adhérent", active: false, onClick: () => navigate("/espace-adherent/connexion") }]}>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <h2 className="auth-h2" style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>
            Connexion
          </h2>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: "#4F6058" }}>
            Administrateur, trésorier, secrétaire ou comptable : connectez-vous avec votre e-mail professionnel et le code de
            votre application d'authentification (Google Authenticator, Microsoft Authenticator…).
          </p>
        </div>

        {etape === 1 ? (
          <form onSubmit={demarrerConnexion} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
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
          <form onSubmit={seConnecter} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {inscription ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 13, color: "#4F6058", background: "#F4F6F4", borderRadius: 10, padding: "14px 16px" }}>
                <strong style={{ color: "#1A2B22" }}>Première connexion : configurez votre authenticator</strong>
                <span>
                  Scannez ce QR code avec Google Authenticator ou Microsoft Authenticator, puis entrez ci-dessous le code à 6
                  chiffres qu'il affiche.
                </span>
                {qrCodeDataUrl && (
                  <img src={qrCodeDataUrl} alt="QR code à scanner avec votre application d'authentification" style={{ alignSelf: "center", width: 180, height: 180 }} />
                )}
                <details>
                  <summary style={{ cursor: "pointer", fontWeight: 700 }}>Impossible de scanner ? Saisir la clé manuellement</summary>
                  <code style={{ display: "block", marginTop: 6, wordBreak: "break-all", fontSize: 12 }}>{inscription.secret}</code>
                </details>
              </div>
            ) : (
              <div style={{ fontSize: 13, color: "#4F6058", background: "#F4F6F4", borderRadius: 10, padding: "10px 12px" }}>
                Entrez le code à 6 chiffres affiché par votre application d'authentification.
              </div>
            )}
            <div>
              <label className="auth-label" htmlFor="code">
                Code de l'authenticator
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
            <button
              type="button"
              onClick={() => {
                setEtape(1);
                setCode("");
                setInscription(null);
              }}
              className="auth-lnk"
              style={{ textDecoration: "none", color: "#4F6058", textAlign: "center" }}
            >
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
