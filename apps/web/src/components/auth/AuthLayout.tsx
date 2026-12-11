import type { ReactNode } from "react";
import { urlLogo, useLogoSite } from "../../hooks/useLogoSite";

interface Segment {
  label: string;
  active: boolean;
  onClick: () => void;
}

// Pas de valeur de repli vers "http://localhost:3000" : tant que le site
// vitrine public n'est pas déployé et VITE_SITE_URL pas configurée pour le
// build de production, le bouton "Retour" ne doit jamais pointer vers une
// adresse locale (ça casserait la navigation pour un vrai visiteur).
const URL_SITE = import.meta.env.VITE_SITE_URL;

/**
 * Habillage partagé des écrans de connexion / inscription (adopté depuis la
 * maquette de design). Volontairement en dehors du thème CSS variables de
 * l'appli (var(--color-primary), etc.) : ces écrans sont pré-connexion, sans
 * préférence d'affichage chargée, et ce look leur est propre pour le moment.
 * Carte unique recentrée, sans panneau de présentation latéral.
 */
export function AuthLayout({ segments, children }: { segments: Segment[]; children: ReactNode }) {
  const logoCheminR2 = useLogoSite();

  return (
    <div style={{ minHeight: "100vh", background: "#F4F6F4", fontFamily: "Inter, system-ui, sans-serif", color: "#12201A" }} className="flex items-center justify-center">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap');
        .auth-seg{flex:1;min-height:44px;border:0;border-radius:9px;background:transparent;font:600 14px Inter,sans-serif;color:#4F6058;cursor:pointer}
        .auth-seg[aria-pressed="true"]{background:#fff;color:#0B4F40;box-shadow:0 1px 3px rgba(18,32,26,.14)}
        .auth-fld{width:100%;box-sizing:border-box;min-height:48px;padding:0 14px;border:1.5px solid #CBD5CF;border-radius:10px;font:400 16px Inter,sans-serif;color:#12201A;background:#fff}
        .auth-fld:focus{outline:3px solid #BFE3D7;border-color:#12705A}
        .auth-btn{display:flex;align-items:center;justify-content:center;gap:8px;min-height:48px;width:100%;border:0;border-radius:10px;background:#12705A;color:#fff;font:600 16px Inter,sans-serif;cursor:pointer}
        .auth-btn:hover{background:#0B4F40}
        .auth-btn:disabled{opacity:.6;cursor:wait}
        .auth-lnk{border:0;background:none;padding:0;font:600 14px Inter,sans-serif;color:#0B4F40;cursor:pointer;text-decoration:underline}
        .auth-label{display:block;font:600 14px Inter,sans-serif;margin-bottom:6px}
        .auth-h1,.auth-h2{font-family:'Plus Jakarta Sans',Inter,sans-serif}
      `}</style>

      <div className="flex flex-col gap-4 w-full px-4 py-8 sm:px-6" style={{ maxWidth: 440 }}>
        {URL_SITE && (
          <a
            href={URL_SITE}
            style={{
              textDecoration: "none",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              minHeight: 56,
              width: "100%",
              boxSizing: "border-box",
              border: "1.5px solid #0B4F40",
              borderRadius: 14,
              background: "#fff",
              color: "#0B4F40",
              fontFamily: "'Plus Jakarta Sans', Inter, sans-serif",
              fontWeight: 800,
              fontSize: 17,
            }}
          >
            ← Retour
          </a>
        )}
        <div style={{ width: "100%", boxSizing: "border-box", background: "#fff", border: "1px solid #E3E8E4", borderRadius: 20, boxShadow: "0 12px 32px rgba(18,32,26,0.08)", display: "flex", flexDirection: "column", gap: 24 }} className="p-6 sm:p-8">
          <div className="flex items-center gap-2.5">
            {logoCheminR2 ? (
              <img src={urlLogo(logoCheminR2)} alt="ASOFASO" style={{ width: 36, height: 36, borderRadius: 10, objectFit: "cover" }} />
            ) : (
              <div style={{ width: 36, height: 36, borderRadius: 10, background: "#0B4F40", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }} className="auth-h1">
                <span style={{ fontWeight: 800, fontSize: 17 }}>A</span>
              </div>
            )}
            <span className="auth-h1" style={{ fontSize: 17, fontWeight: 800, letterSpacing: "0.02em" }}>
              ASOFASO
            </span>
          </div>
          <div style={{ display: "flex", gap: 4, padding: 4, background: "#EAEFEB", borderRadius: 12 }}>
            {segments.map((s) => (
              <button key={s.label} type="button" className="auth-seg" aria-pressed={s.active} onClick={s.onClick}>
                {s.label}
              </button>
            ))}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
