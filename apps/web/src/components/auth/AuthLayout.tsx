import type { ReactNode } from "react";

interface Segment {
  label: string;
  active: boolean;
  onClick: () => void;
}

const ICONES = [
  <path key="a" d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  <>
    <path key="b1" d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
    <path key="b2" d="M9 8h6M9 12h6" />
  </>,
  <>
    <path key="c1" d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18" />
  </>,
];

const ARGUMENTS = [
  "Suivi des paiements et des retards en temps réel",
  "Reçus et historique accessibles à chaque adhérent",
  "Virement, Wero ou espèces : tout est enregistré",
];

/**
 * Habillage partagé des écrans de connexion / inscription (adopté depuis la
 * maquette de design). Volontairement en dehors du thème CSS variables de
 * l'appli (var(--color-primary), etc.) : ces écrans sont pré-connexion, sans
 * préférence d'affichage chargée, et ce look leur est propre pour le moment.
 */
export function AuthLayout({ segments, children }: { segments: Segment[]; children: ReactNode }) {
  return (
    <div style={{ minHeight: "100vh", background: "#F4F6F4", fontFamily: "Inter, system-ui, sans-serif", color: "#12201A" }} className="flex flex-wrap">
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

      {/* Panneau de présentation : masqué sous le breakpoint md pour laisser toute la
          place au formulaire sur mobile (sinon un pavé fixe de 56px de marge et un
          titre à 40px écrasaient l'écran sur un petit téléphone). */}
      <div
        className="hidden md:flex md:flex-1 flex-col justify-between gap-12 p-10 lg:p-14"
        style={{ flexBasis: 440, boxSizing: "border-box", background: "#0B4F40", color: "#fff" }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, background: "#fff", color: "#0B4F40", display: "flex", alignItems: "center", justifyContent: "center" }} className="auth-h1">
            <span style={{ fontWeight: 800, fontSize: 22 }}>A</span>
          </div>
          <span className="auth-h1" style={{ fontSize: 22, fontWeight: 800, letterSpacing: "0.02em" }}>
            ASOFASO
          </span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
          <h1 className="auth-h1 text-[32px] lg:text-[40px]" style={{ margin: 0, lineHeight: 1.15, fontWeight: 800, maxWidth: 440 }}>
            Les cotisations de l'association, claires pour tous.
          </h1>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {ARGUMENTS.map((texte, i) => (
              <div key={texte} style={{ display: "flex", gap: 14, alignItems: "center" }}>
                <div style={{ width: 40, height: 40, borderRadius: 10, background: "rgba(255,255,255,0.12)", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    {ICONES[i]}
                  </svg>
                </div>
                <span style={{ fontSize: 16, lineHeight: 1.4, color: "#D6EBE3" }}>{texte}</span>
              </div>
            ))}
          </div>
        </div>
        <span style={{ fontSize: 13, color: "#B7D6CB" }}>Association ASOFASO · Espace de gestion</span>
      </div>

      <div className="flex-1 w-full flex items-center justify-center px-4 py-8 sm:px-6 md:py-10">
        <div style={{ width: "100%", maxWidth: 440, boxSizing: "border-box", background: "#fff", border: "1px solid #E3E8E4", borderRadius: 20, boxShadow: "0 12px 32px rgba(18,32,26,0.08)", display: "flex", flexDirection: "column", gap: 24 }} className="p-6 sm:p-8">
          {/* Repère de marque affiché uniquement sur mobile, puisque le panneau vert ci-dessus est masqué à cette largeur. */}
          <div className="flex md:hidden items-center gap-2.5">
            <div style={{ width: 36, height: 36, borderRadius: 10, background: "#0B4F40", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }} className="auth-h1">
              <span style={{ fontWeight: 800, fontSize: 17 }}>A</span>
            </div>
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
