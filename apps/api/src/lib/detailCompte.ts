import {
  adhesionPayee,
  cotisationsDues,
  cotisationsPayees,
  moisReference,
  niveauRelance,
  resteAdhesion,
  resteCotisations,
  resteTotal,
  statutPaiementCompte,
  tarifDuCompte,
  tropPercu,
  type Compte,
  type Paiement,
  type ParametresTarifs,
} from "@asofaso/core";

const LIBELLES_STATUT: Record<string, string> = {
  a_jour: "À jour",
  a_jour_avance: "À jour (avance)",
  retard: "Retard",
  adhesion_a_regler: "Frais d'adhésion à régler",
  compte_clos_solde_du: "Compte clos — solde dû",
};

export function calculerDetailCompte(compte: Compte, paiements: Paiement[], params: ParametresTarifs, dateReference: Date, jourLimite: number) {
  const moisRef = moisReference(dateReference, jourLimite);
  const tarif = tarifDuCompte(compte, params);
  const du = cotisationsDues(compte, params, moisRef);
  const paye = cotisationsPayees(paiements, compte.numero);
  const resteCot = resteCotisations(du, paye);
  const adhPayee = adhesionPayee(paiements, compte.numero);
  const resteAdh = resteAdhesion(compte.fraisAdhesionDus, adhPayee);
  const resultat = statutPaiementCompte(compte, paiements, params, moisRef);
  const niveau = niveauRelance(compte, resultat.moisRetard, resteAdh, params.seuils);
  const tp = tropPercu(compte, paiements);

  return {
    moisRef,
    tarif,
    du,
    paye,
    resteCotisations: resteCot,
    adhesionDue: compte.fraisAdhesionDus,
    adhesionPayee: adhPayee,
    resteAdhesion: resteAdh,
    resteTotal: resteTotal(resteCot, resteAdh),
    moisRetard: resultat.moisRetard,
    statut: resultat.statut,
    statutLabel: LIBELLES_STATUT[resultat.statut],
    niveau,
    tropPercu: tp,
  };
}

export type DetailCompte = ReturnType<typeof calculerDetailCompte>;
