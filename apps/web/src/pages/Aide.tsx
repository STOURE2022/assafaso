import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { Role } from "@asofaso/shared";
import { LIBELLES_ROLES, ROLES } from "@asofaso/shared";
import type { Utilisateur } from "../hooks/useSession";

const CLE_ETAPES = "asofaso_aide_etapes_faites";
const CLE_DEMO = "asofaso_mode_demo";

function lireStockage<T>(cle: string, defaut: T): T {
  try {
    const brut = localStorage.getItem(cle);
    return brut ? (JSON.parse(brut) as T) : defaut;
  } catch {
    return defaut;
  }
}

function ecrireStockage(cle: string, valeur: unknown) {
  try {
    localStorage.setItem(cle, JSON.stringify(valeur));
  } catch {
    // Stockage indisponible (navigation privée, quota) : la checklist reste utilisable, juste non mémorisée.
  }
}

const ETAPES_PAR_ROLE: Record<Role, string[]> = {
  Administrateur: [
    "Compléter les paramètres de l'association (IBAN, tarifs, seuils de relance)",
    "Créer un compte pour chaque membre du personnel",
    "Relire le rapport d'import et valider les anomalies signalées",
    "Personnaliser les modèles de message de relance",
  ],
  Tresorier: [
    "Vérifier les paiements enregistrés aujourd'hui",
    "Déposer les espèces en attente depuis plus de 15 jours",
    "Relancer les comptes au niveau le plus élevé",
    "Télécharger un reçu à la demande depuis une fiche compte",
  ],
  Secretaire: [
    "Consulter la liste des comptes à relancer",
    "Envoyer une relance par WhatsApp ou e-mail",
    "Mettre à jour le téléphone ou l'e-mail d'un adhérent",
  ],
  Comptable: [
    "Consulter le tableau de bord et les indicateurs du mois",
    "Exporter le rapport des retards en Excel",
    "Vérifier les écarts signalés sur les remises en banque",
  ],
  LectureSeule: ["Consulter le tableau de bord", "Ouvrir la fiche d'un compte", "Consulter le listing des adhérents"],
  admin_web: [
    "Renseigner les dirigeants du bureau (nom, fonction, photo)",
    "Compléter les missions, réalisations et actualités du site public",
    "Ajouter les contacts WhatsApp affichés sur la page Adhésion",
    "Traiter les demandes d'adhésion en ligne (valider ou refuser)",
  ],
};

const QUESTIONS = [
  { id: "paiement", titre: "Comment enregistrer un paiement ?", reponse: "Ouvrez « Paiements » puis « Nouveau paiement », recherchez le compte, choisissez le nombre de mois et le mode de règlement. Le reçu est généré automatiquement." },
  { id: "relance", titre: "Comment relancer un compte en retard ?", reponse: "Ouvrez « Relances à faire », choisissez WhatsApp ou e-mail : le message est prérempli, vous confirmez l'envoi après l'avoir effectué." },
  { id: "export", titre: "Comment exporter un rapport ?", reponse: "Chaque écran de rapport propose un bouton d'export Excel ou CSV en haut à droite ; l'export est consigné dans le journal d'audit." },
  { id: "recu", titre: "Où retrouver le reçu d'un paiement ?", reponse: "Depuis la fiche du compte ou l'écran « Paiements », cliquez sur « Reçu » sur la ligne concernée pour le télécharger." },
];

export function Aide({ utilisateur }: { utilisateur: Utilisateur }) {
  const [role, setRole] = useState<Role>(utilisateur.role);
  const [etapesFaites, setEtapesFaites] = useState<Record<string, boolean>>(() => lireStockage(CLE_ETAPES, {}));
  const [questionOuverte, setQuestionOuverte] = useState<string | null>(null);
  const [demoActif, setDemoActif] = useState(() => lireStockage(CLE_DEMO, false));

  useEffect(() => ecrireStockage(CLE_ETAPES, etapesFaites), [etapesFaites]);
  useEffect(() => ecrireStockage(CLE_DEMO, demoActif), [demoActif]);

  function basculerEtape(cle: string) {
    setEtapesFaites((e) => ({ ...e, [cle]: !e[cle] }));
  }

  return (
    <div className="max-w-3xl flex flex-col gap-5">
      {demoActif && (
        <div className="bg-[var(--color-warning-bg)] border border-[var(--color-warning)] rounded-xl px-4 py-3 text-sm font-semibold text-[var(--color-warning)] flex justify-between items-center gap-3 flex-wrap">
          <span>MODE DÉMO — rappel visuel pour une session de formation. Les actions restent réelles : vérifiez chaque écran avant de valider.</span>
          <button
            onClick={() => setDemoActif(false)}
            className="bg-transparent border border-[var(--color-warning)] text-[var(--color-warning)] rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer"
          >
            Quitter
          </button>
        </div>
      )}

      <div>
        <h1 className="text-2xl font-extrabold m-0">Aide et prise en main</h1>
        <p className="text-sm text-[var(--color-text-muted)] mt-1.5 max-w-lg">
          Un guide pas à pas selon votre rôle, et un rappel visuel pour vos sessions de formation.
        </p>
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5.5 flex justify-between items-center gap-4 flex-wrap">
        <div className="max-w-md">
          <div className="font-extrabold text-sm">Mode démo</div>
          <p className="text-[13px] text-[var(--color-text-muted)] mt-1 mb-0">
            Affiche un bandeau rappelant qu'une session de formation est en cours, pour inciter à la prudence avant de
            valider un écran. N'empêche pas techniquement une action : restez attentif.
          </p>
        </div>
        <button
          onClick={() => setDemoActif((v) => !v)}
          className="rounded-lg border px-4.5 py-2.5 text-sm font-bold cursor-pointer whitespace-nowrap"
          style={{
            background: demoActif ? "var(--color-surface)" : "var(--color-primary)",
            color: demoActif ? "var(--color-text)" : "#ffffff",
            borderColor: demoActif ? "var(--color-border)" : "var(--color-primary)",
          }}
        >
          {demoActif ? "Désactiver le mode démo" : "Essayer le mode démo"}
        </button>
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5.5 flex flex-col gap-4">
        <div className="flex justify-between items-center gap-3 flex-wrap">
          <h2 className="m-0 text-base font-extrabold">Mes premiers pas</h2>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
            aria-label="Choisir un rôle"
            className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-[13px] font-semibold"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {LIBELLES_ROLES[r]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-0.5">
          {ETAPES_PAR_ROLE[role].map((texte, i) => {
            const cle = `${role}:${i}`;
            const fait = !!etapesFaites[cle];
            return (
              <label key={cle} className="flex items-start gap-3 py-2.5 px-1 cursor-pointer">
                <input type="checkbox" checked={fait} onChange={() => basculerEtape(cle)} className="w-[18px] h-[18px] mt-0.5 flex-none" />
                <span
                  className="text-sm"
                  style={fait ? { textDecoration: "line-through", color: "var(--color-text-muted)" } : undefined}
                >
                  {texte}
                </span>
              </label>
            );
          })}
        </div>

        <Link to="/aide/installer" className="text-sm font-bold no-underline text-[var(--color-primary)] self-start">
          Comment installer l'application sur mon appareil →
        </Link>
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5.5">
        <h2 className="m-0 mb-3 text-base font-extrabold">Questions fréquentes</h2>
        {QUESTIONS.map((q) => {
          const ouvert = questionOuverte === q.id;
          return (
            <div key={q.id} className="border-t border-[var(--color-border)]">
              <button
                onClick={() => setQuestionOuverte(ouvert ? null : q.id)}
                className="w-full flex justify-between items-center gap-3 bg-transparent border-none py-3.5 px-0.5 text-sm font-bold text-left cursor-pointer"
              >
                {q.titre}
                <span className="text-[13px] text-[var(--color-text-muted)] flex-none">{ouvert ? "−" : "+"}</span>
              </button>
              {ouvert && <p className="m-0 mb-3.5 text-[13px] text-[var(--color-text-muted)] max-w-xl">{q.reponse}</p>}
            </div>
          );
        })}
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5.5 text-[13px] text-[var(--color-text-muted)]">
        Besoin d'aide supplémentaire ? Contactez l'administrateur de l'association, ou écrivez à{" "}
        <a href="mailto:contact@asofaso.fr" className="text-[var(--color-primary)] no-underline">
          contact@asofaso.fr
        </a>
        .
      </div>
    </div>
  );
}
