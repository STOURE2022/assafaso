import {
  adhesionPayee,
  moisReference,
  niveauRelance,
  resteAdhesion,
  resteTotal,
  statutPaiementCompte,
  tarifDuCompte,
  tropPercu,
  type Compte,
  type Paiement,
  type ParametresTarifs,
} from "@asofaso/core";

/**
 * Indicateurs agrégés (tableau de bord, rapport d'import, rapport des retards) —
 * calculés une seule fois ici à partir des données en base, réutilisés partout.
 */
export function calculerIndicateurs(comptes: Compte[], paiements: Paiement[], params: ParametresTarifs, dateReference: Date, jourLimite: number) {
  const moisRef = moisReference(dateReference, jourLimite);
  const paiementsParCompte = new Map<number, Paiement[]>();
  for (const p of paiements) {
    const liste = paiementsParCompte.get(p.compteNumero) ?? [];
    liste.push(p);
    paiementsParCompte.set(p.compteNumero, liste);
  }

  let aJour = 0;
  let enRetard = 0;
  const parNiveau = { 1: 0, 2: 0, 3: 0, 4: 0 };
  let resteRecouvrable = 0;
  const retards: Array<{ numero: number; moisRetard: number; montant: number }> = [];
  const comptesClosAvecSolde: Array<{ numero: number; solde: number }> = [];
  const tropPercus: Array<{ numero: number; montant: number }> = [];

  for (const c of comptes) {
    const mesPaiements = paiementsParCompte.get(c.numero) ?? [];
    const resultat = statutPaiementCompte(c, mesPaiements, params, moisRef);
    const tarif = tarifDuCompte(c, params);
    const resteAdh = resteAdhesion(c.fraisAdhesionDus, adhesionPayee(mesPaiements, c.numero));

    if (c.statut === "Actif") {
      if (resultat.statut === "a_jour" || resultat.statut === "a_jour_avance") aJour++;
      const resteCot = resultat.statut === "retard" ? resultat.moisRetard * tarif : 0;
      if (resultat.statut === "retard") {
        enRetard++;
        retards.push({ numero: c.numero, moisRetard: resultat.moisRetard, montant: resteCot });
      }
      const niveau = niveauRelance(c, resultat.moisRetard, resteAdh, params.seuils);
      if (niveau >= 1 && niveau <= 4) parNiveau[niveau as 1 | 2 | 3 | 4]++;
      resteRecouvrable += resteCot + resteAdh;
    } else {
      const solde = resteTotal(0, resteAdh);
      if (solde > 0) comptesClosAvecSolde.push({ numero: c.numero, solde });
      const tp = tropPercu(c, mesPaiements);
      if (tp > 0) tropPercus.push({ numero: c.numero, montant: tp });
    }
  }

  retards.sort((a, b) => b.moisRetard - a.moisRetard || b.montant - a.montant);

  return {
    moisRef,
    comptesActifs: comptes.filter((c) => c.statut === "Actif").length,
    aJour,
    enRetard,
    parNiveau,
    resteRecouvrable,
    plusGrosRetards: retards.slice(0, 10),
    comptesClosAvecSolde,
    tropPercus,
  };
}

export function encaissementsAnnee(paiements: Paiement[], annee: number) {
  let cotisation = 0;
  let adhesion = 0;
  for (const p of paiements) {
    if (!p.moisConcerne?.startsWith(String(annee))) continue;
    if (p.statut !== "valide") continue;
    if (p.type === "Cotisation") cotisation += p.montant;
    if (p.type === "Adhesion") adhesion += p.montant;
  }
  return { cotisation, adhesion };
}
