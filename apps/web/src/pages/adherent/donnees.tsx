import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { api, ApiError } from "../../lib/api";

/**
 * Espace adhérent (refonte « simple comme un téléphone ») : données du
 * tableau de bord partagées entre les écrans (Accueil, Payer, Paiements, Ma
 * famille, Papiers, Moi) via un contexte, pour n'appeler
 * /api/membre/tableau-de-bord qu'une fois par visite et le recharger après
 * chaque action (déclaration, envoi de papier, demande…).
 */

export interface DemandePersonne {
  id: number;
  nom: string;
  prenom: string;
  statut: "EnAttente" | "Validee" | "Refusee";
  motifRefus: string | null;
  creeLe: string;
}

export interface DemandeCoordonnees {
  id: number;
  telephone: string | null;
  telephone2: string | null;
  telephone3: string | null;
  telephone4: string | null;
  email: string | null;
  statut: "EnAttente" | "Validee" | "Refusee";
  motifRefus: string | null;
  creeLe: string;
}

export interface PaiementAdherent {
  id: number;
  type: string;
  moisConcerne: string | null;
  montant: number;
  mode: string;
  statut: string;
  recuId: number | null;
}

export interface RecuAnnuelAdherent {
  id: number;
  numero: string;
  annee: number;
  montant: number;
  genereLe: string;
}

export interface DemandeDocumentAdherent {
  id: number;
  libelle: string;
  note: string | null;
  statut: "EnAttente" | "Recu" | "Validee" | "Refusee";
  documentNomOriginal: string | null;
  motifRefus: string | null;
  demandeLe: string;
  recuLe: string | null;
}

export interface DonneesAdherent {
  compte: {
    numero: number;
    nomPayeur: string;
    prenomsPayeur: string;
    formule: "Famille" | "Individuel";
    statut: string;
    debutCotisation: string;
    finCotisation: string | null;
    telephone: string | null;
    telephone2: string | null;
    telephone3: string | null;
    telephone4: string | null;
    email: string | null;
  };
  coordonneesPaiement: {
    iban: string | null;
    bic: string | null;
    titulaireCompte: string | null;
    numeroWero: string | null;
  };
  detail: {
    moisRef: string;
    tarif: number;
    du: number;
    paye: number;
    resteCotisations: number;
    adhesionDue: number;
    adhesionPayee: number;
    resteAdhesion: number;
    resteTotal: number;
    moisRetard: number;
    statut: "a_jour" | "a_jour_avance" | "retard" | "adhesion_a_regler" | "compte_clos_solde_du";
    statutLabel: string;
    niveau: number;
  };
  personnes: Array<{ nom: string; prenom: string; role: string }>;
  paiements: PaiementAdherent[];
  recusAnnuels: RecuAnnuelAdherent[];
  demandesDocuments: DemandeDocumentAdherent[];
  assembleesAVenir: Array<{ id: number; titre: string; date: string; lieu: string | null }>;
  demandesPersonnes: DemandePersonne[];
  demandesCoordonnees: DemandeCoordonnees[];
}

interface ContexteAdherent {
  donnees: DonneesAdherent | null;
  erreur: string | null;
  recharger: () => Promise<void>;
  deconnexion: () => Promise<void>;
  demanderConfirmation: (message: string, action: () => void) => void;
}

const Contexte = createContext<ContexteAdherent | null>(null);

export function FournisseurAdherent({ onDeconnexion, children }: { onDeconnexion: () => Promise<void> | void; children: ReactNode }) {
  const [donnees, setDonnees] = useState<DonneesAdherent | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{ message: string; action: () => void } | null>(null);

  const recharger = useCallback(async () => {
    try {
      const d = await api<DonneesAdherent>("/membre/tableau-de-bord");
      setDonnees(d);
      setErreur(null);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de chargement.");
    }
  }, []);

  useEffect(() => {
    recharger();
  }, [recharger]);

  const deconnexion = useCallback(async () => {
    await onDeconnexion();
  }, [onDeconnexion]);

  const demanderConfirmation = useCallback((message: string, action: () => void) => {
    setConfirmation({ message, action });
  }, []);

  const valeur = useMemo(
    () => ({ donnees, erreur, recharger, deconnexion, demanderConfirmation }),
    [donnees, erreur, recharger, deconnexion, demanderConfirmation]
  );

  return (
    <Contexte.Provider value={valeur}>
      {children}
      {confirmation && (
        <ConfirmDialog
          message={confirmation.message}
          onAnnuler={() => setConfirmation(null)}
          onConfirmer={() => {
            const { action } = confirmation;
            setConfirmation(null);
            action();
          }}
        />
      )}
    </Contexte.Provider>
  );
}

export function useAdherent(): ContexteAdherent {
  const ctx = useContext(Contexte);
  if (!ctx) throw new Error("useAdherent doit être utilisé sous FournisseurAdherent.");
  return ctx;
}

/* ---------- Aides communes ---------- */

export const MOIS_COURTS = ["Janv.", "Févr.", "Mars", "Avril", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];
export const MOIS_LONGS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

export const LIBELLES_MODE: Record<string, string> = { Especes: "Espèces", Virement: "Virement", Wero: "Wero", Cheque: "Chèque", Carte: "Carte", Autre: "Autre" };
export const LIBELLES_TYPE: Record<string, string> = { Cotisation: "Cotisation", Adhesion: "Frais d'adhésion", Autre: "Autre" };

/** Montant lisible : « 10 € », « 12,50 € » (sans décimales inutiles, pour un public peu lecteur). */
export function euros(centimes: number): string {
  const entier = centimes % 100 === 0;
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: entier ? 0 : 2, maximumFractionDigits: 2 }) + " €";
}

/** « 2026-10-01 » ou « 2026-10 » → « octobre 2026 ». */
export function libelleMois(iso: string, forme: "long" | "court" = "long"): string {
  const [a, m] = iso.split("-");
  const idx = Number(m) - 1;
  const nom = (forme === "long" ? MOIS_LONGS : MOIS_COURTS)[idx] ?? m;
  return `${nom} ${a}`;
}

export function moisPlus(iso: string, n: number): string {
  const [a, m] = iso.split("-").map(Number);
  const idx = (a ?? 0) * 12 + ((m ?? 1) - 1) + n;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}-01`;
}

export function dateFr(iso: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" }): string {
  return new Date(iso).toLocaleDateString("fr-FR", options);
}

/** Jusqu'à 3 mois : on les nomme ; au-delà, le nombre et la période (règle de la maquette). */
export function decrirePeriode(mois: string[]): string {
  if (mois.length === 0) return "";
  if (mois.length === 1) return libelleMois(mois[0]!);
  if (mois.length <= 3) {
    const noms = mois.map((m) => MOIS_LONGS[Number(m.slice(5, 7)) - 1] ?? m);
    const annee = mois[mois.length - 1]!.slice(0, 4);
    const memeAnnee = mois.every((m) => m.slice(0, 4) === annee);
    return memeAnnee ? `${noms.slice(0, -1).join(", ")} et ${noms[noms.length - 1]} ${annee}` : mois.map((m) => libelleMois(m)).join(", ");
  }
  const premier = mois[0]!;
  const dernier = mois[mois.length - 1]!;
  const anneeComplete = mois.length === 12 && premier.slice(5, 7) === "01" && dernier.slice(5, 7) === "12";
  if (anneeComplete) return `${mois.length} mois : toute l'année ${premier.slice(0, 4)}`;
  return `${mois.length} mois : de ${libelleMois(premier)} à ${libelleMois(dernier)}`;
}

/** Mois de cotisation dus et non réglés (ni validés ni déclarés), du plus ancien au plus récent, jusqu'au mois de référence. */
export function moisEnRetard(donnees: DonneesAdherent): string[] {
  const couverts = new Set(
    donnees.paiements
      .filter((p) => p.type === "Cotisation" && (p.statut === "valide" || p.statut === "en_attente_validation") && p.moisConcerne)
      .map((p) => p.moisConcerne!.slice(0, 7))
  );
  const resultat: string[] = [];
  // On remonte du mois de référence vers le début : le serveur ne compte que
  // `moisRetard` mois, on s'arrête donc dès qu'on les a retrouvés.
  let mois = donnees.detail.moisRef;
  let garde = 0;
  while (resultat.length < donnees.detail.moisRetard && mois >= donnees.compte.debutCotisation && garde < 600) {
    if (!couverts.has(mois.slice(0, 7))) resultat.unshift(mois);
    mois = moisPlus(mois, -1);
    garde++;
  }
  return resultat;
}

/** Dernier mois de cotisation validé (« Payé jusqu'à … »), ou null. */
export function dernierMoisPaye(donnees: DonneesAdherent): string | null {
  const mois = donnees.paiements
    .filter((p) => p.type === "Cotisation" && p.statut === "valide" && p.moisConcerne)
    .map((p) => p.moisConcerne!)
    .sort();
  return mois[mois.length - 1] ?? null;
}

export type EtatMois = "ok" | "att" | "ko" | "fut" | "hors";

export interface CaseMois {
  mois: string;
  libelle: string;
  etat: EtatMois;
  montant: number | null;
  recuId: number | null;
}

/** Les douze cases de l'année : payé / en attente / à payer / pas encore / hors période. */
export function construireGrille(donnees: DonneesAdherent, annee: number): CaseMois[] {
  return MOIS_COURTS.map((libelle, i) => {
    const mois = `${annee}-${String(i + 1).padStart(2, "0")}-01`;
    const paiement = donnees.paiements.find((p) => p.type === "Cotisation" && p.moisConcerne === mois && p.statut === "valide");
    const declare = donnees.paiements.find((p) => p.type === "Cotisation" && p.moisConcerne === mois && p.statut === "en_attente_validation");
    const dansPeriode = mois >= donnees.compte.debutCotisation && (!donnees.compte.finCotisation || mois <= donnees.compte.finCotisation);
    const atteint = mois <= donnees.detail.moisRef;

    if (paiement) return { mois, libelle, etat: "ok", montant: paiement.montant, recuId: paiement.recuId };
    if (declare) return { mois, libelle, etat: "att", montant: declare.montant, recuId: null };
    if (!dansPeriode) return { mois, libelle, etat: "hors", montant: null, recuId: null };
    if (atteint) return { mois, libelle, etat: "ko", montant: donnees.detail.tarif, recuId: null };
    return { mois, libelle, etat: "fut", montant: null, recuId: null };
  });
}

/** Prénom à afficher (« Bonjour Mamadou ») : premier prénom du titulaire, sinon le nom. */
export function prenomAffiche(donnees: DonneesAdherent): string {
  const prenom = donnees.compte.prenomsPayeur.trim().split(/\s+/)[0];
  return prenom || donnees.compte.nomPayeur;
}

/** Icônes SVG (traits lucide), sans dépendance supplémentaire. */
export function Icone({ nom, className = "" }: { nom: string; className?: string }) {
  const trace: Record<string, ReactNode> = {
    carte: (
      <>
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <path d="M2 10h20" />
      </>
    ),
    calendrier: (
      <>
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <path d="M16 2v4M8 2v4M3 10h18" />
      </>
    ),
    calendrierOk: (
      <>
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <path d="M16 2v4M8 2v4M3 10h18" />
        <path d="M8 15l2 2 4-4" />
      </>
    ),
    message: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
    famille: (
      <>
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    personne: (
      <>
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </>
    ),
    ajouterPersonne: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="8.5" cy="7" r="4" />
        <path d="M20 8v6M23 11h-6" />
      </>
    ),
    maison: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
    coche: <path d="M20 6L9 17l-5-5" />,
    croix: <path d="M18 6L6 18M6 6l12 12" />,
    alerte: (
      <>
        <circle cx="12" cy="12" r="10" />
        <path d="M12 8v4M12 16h.01" />
      </>
    ),
    info: (
      <>
        <circle cx="12" cy="12" r="10" />
        <path d="M12 16v-4M12 8h.01" />
      </>
    ),
    horloge: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    cloche: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.7 21a2 2 0 0 1-3.4 0" />
      </>
    ),
    telephone: (
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.6a2 2 0 0 1-.5 2.1L8 9.7a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.8.3 1.7.5 2.6.7a2 2 0 0 1 1.7 2z" />
    ),
    whatsapp: <path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.4 8.4 8.4 0 0 1-4-1L3 21l2.1-5.4a8.4 8.4 0 1 1 15.9-4.1z" />,
    document: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6M9 13h6M9 17h6" />
      </>
    ),
    photo: (
      <>
        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
        <circle cx="12" cy="13" r="4" />
      </>
    ),
    telecharger: <path d="M12 3v12M6 11l6 6 6-6M4 21h16" />,
    copier: (
      <>
        <rect x="9" y="9" width="13" height="13" rx="2" />
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
      </>
    ),
    banque: <path d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11M8 14v3M12 14v3M16 14v3" />,
    mobile: (
      <>
        <rect x="5" y="2" width="14" height="20" rx="2" />
        <path d="M12 18h.01" />
      </>
    ),
    crayon: (
      <>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
      </>
    ),
    sortie: (
      <>
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <path d="M16 17l5-5-5-5M21 12H9" />
      </>
    ),
    bouclier: (
      <>
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="M9 12l2 2 4-4" />
      </>
    ),
    lieu: (
      <>
        <path d="M12 2a8 8 0 0 0-8 8c0 5.5 8 12 8 12s8-6.5 8-12a8 8 0 0 0-8-8z" />
        <circle cx="12" cy="10" r="3" />
      </>
    ),
    coeur: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z" />,
    enfant: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M5 21a7 7 0 0 1 14 0" />
      </>
    ),
    parents: (
      <>
        <circle cx="9" cy="7" r="4" />
        <path d="M3 21a6 6 0 0 1 12 0" />
        <circle cx="17" cy="9" r="2.5" />
        <path d="M15 21a4 4 0 0 1 7-2.5" />
      </>
    ),
    installer: (
      <>
        <rect x="5" y="2" width="14" height="20" rx="2" />
        <path d="M12 7v7M9 11l3 3 3-3" />
      </>
    ),
    retour: <path d="M15 18l-6-6 6-6" />,
    chevron: <path d="M9 18l6-6-6-6" />,
  };
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {trace[nom] ?? null}
    </svg>
  );
}
