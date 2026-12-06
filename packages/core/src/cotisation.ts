/**
 * Règles de calcul des cotisations — section 4 du cahier des charges.
 * Module pur : aucun accès réseau ni base de données. Montants en centimes.
 */
import { maxMonth, minMonth, monthIndex, monthsBetweenInclusive, type MoisISO } from "./dates";

export type Formule = "Famille" | "Individuel";
export type StatutCompte = "Actif" | "Abandon" | "Décédé" | "Exclu";
export type TypePaiement = "Cotisation" | "Adhesion" | "Autre";
export type StatutPaiement = "en_attente_validation" | "valide" | "refuse" | "annule";

export interface Compte {
  numero: number;
  formule: Formule;
  statut: StatutCompte;
  debutCotisation: MoisISO;
  finCotisation: MoisISO | null;
  fraisAdhesionDus: number;
}

export interface Paiement {
  compteNumero: number;
  type: TypePaiement;
  moisConcerne: MoisISO | null;
  montant: number;
  statut: StatutPaiement;
}

export interface SeuilsRelance {
  niveau1: number;
  niveau2: number;
  niveau3: number;
  niveau4: number;
}

export interface ParametresTarifs {
  tarifFamille: number;
  tarifIndividuel: number;
  debutSuivi: MoisISO;
  seuils: SeuilsRelance;
}

export function tarifDuCompte(compte: Compte, params: ParametresTarifs): number {
  return compte.formule === "Famille" ? params.tarifFamille : params.tarifIndividuel;
}

export function moisDus(compte: Compte, params: ParametresTarifs, moisRef: MoisISO): number {
  const debut = maxMonth(compte.debutCotisation, params.debutSuivi);
  const fin = compte.finCotisation ? minMonth(compte.finCotisation, moisRef) : moisRef;
  return monthsBetweenInclusive(debut, fin);
}

export function cotisationsDues(compte: Compte, params: ParametresTarifs, moisRef: MoisISO): number {
  return moisDus(compte, params, moisRef) * tarifDuCompte(compte, params);
}

function sommeValidee(paiements: Paiement[], compteNumero: number, type: TypePaiement): number {
  return paiements
    .filter((p) => p.compteNumero === compteNumero && p.type === type && p.statut === "valide")
    .reduce((s, p) => s + p.montant, 0);
}

export function cotisationsPayees(paiements: Paiement[], compteNumero: number): number {
  return sommeValidee(paiements, compteNumero, "Cotisation");
}

export function adhesionPayee(paiements: Paiement[], compteNumero: number): number {
  return sommeValidee(paiements, compteNumero, "Adhesion");
}

/** Une avance sur l'un n'est jamais déduite du reste de l'autre. */
export function resteCotisations(du: number, paye: number): number {
  return Math.max(0, du - paye);
}

export function resteAdhesion(fraisDus: number, paye: number): number {
  return Math.max(0, fraisDus - paye);
}

export function resteTotal(resteCot: number, resteAdh: number): number {
  return resteCot + resteAdh;
}

export function moisRetard(resteCot: number, tarif: number): number {
  if (tarif <= 0) return 0;
  return Math.ceil(resteCot / tarif);
}

/** Niveau 0 si le compte n'est pas Actif. Un reste d'adhésion seul donne le niveau 1. */
export function niveauRelance(
  compte: Compte,
  retardMois: number,
  resteAdh: number,
  seuils: SeuilsRelance
): number {
  if (compte.statut !== "Actif") return 0;
  if (retardMois >= seuils.niveau4) return 4;
  if (retardMois >= seuils.niveau3) return 3;
  if (retardMois >= seuils.niveau2) return 2;
  if (retardMois >= seuils.niveau1) return 1;
  if (resteAdh > 0) return 1;
  return 0;
}

export function aRelancer(
  niveau: number,
  derniereRelance: Date | null,
  delaiMinJours: number,
  maintenant: Date
): boolean {
  if (niveau <= 0) return false;
  if (!derniereRelance) return true;
  const joursEcoules = (maintenant.getTime() - derniereRelance.getTime()) / (1000 * 60 * 60 * 24);
  return joursEcoules >= delaiMinJours;
}

export type StatutPaiementCompte =
  | "a_jour"
  | "a_jour_avance"
  | "retard"
  | "adhesion_a_regler"
  | "compte_clos_solde_du";

export interface StatutPaiementResult {
  statut: StatutPaiementCompte;
  moisRetard: number;
}

export function statutPaiementCompte(
  compte: Compte,
  paiements: Paiement[],
  params: ParametresTarifs,
  moisRef: MoisISO
): StatutPaiementResult {
  const du = cotisationsDues(compte, params, moisRef);
  const paye = cotisationsPayees(paiements, compte.numero);
  const resteCot = resteCotisations(du, paye);
  const tarif = tarifDuCompte(compte, params);
  const retard = moisRetard(resteCot, tarif);
  const resteAdh = resteAdhesion(compte.fraisAdhesionDus, adhesionPayee(paiements, compte.numero));

  if (compte.statut !== "Actif") {
    const solde = resteTotal(resteCot, resteAdh);
    return { statut: solde > 0 ? "compte_clos_solde_du" : "a_jour", moisRetard: 0 };
  }

  if (retard > 0) return { statut: "retard", moisRetard: retard };
  if (resteAdh > 0) return { statut: "adhesion_a_regler", moisRetard: 0 };

  const paiementFutur = paiements.some(
    (p) =>
      p.compteNumero === compte.numero &&
      p.type === "Cotisation" &&
      p.statut === "valide" &&
      p.moisConcerne !== null &&
      monthIndex(p.moisConcerne) > monthIndex(moisRef)
  );
  return { statut: paiementFutur ? "a_jour_avance" : "a_jour", moisRetard: 0 };
}

/** Paiements au-delà de la fin de cotisation d'un compte clos : trop-perçu. */
export function tropPercu(compte: Compte, paiements: Paiement[]): number {
  if (!compte.finCotisation) return 0;
  const fin = compte.finCotisation;
  return paiements
    .filter(
      (p) =>
        p.compteNumero === compte.numero &&
        p.type === "Cotisation" &&
        p.statut === "valide" &&
        p.moisConcerne !== null &&
        monthIndex(p.moisConcerne) > monthIndex(fin)
    )
    .reduce((s, p) => s + p.montant, 0);
}
