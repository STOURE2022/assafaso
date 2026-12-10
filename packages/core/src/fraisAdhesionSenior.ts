/**
 * Droits d'entrée "senior" (mise à jour 2026) : une personne seule (formule
 * Individuel) âgée de `ageSeniorMin` à `ageSeniorMax` ans inclus au moment de
 * son adhésion doit régler ce montant au lieu du frais d'adhésion standard.
 * Module pur : aucun accès réseau ni base de données.
 */

export interface ParametresFraisAdhesion {
  fraisAdhesionStandard: number;
  fraisAdhesionSenior: number;
  ageSeniorMin: number;
  ageSeniorMax: number;
}

/** Âge en années révolues à la date de référence. */
export function ageAnnees(dateNaissance: string, dateReference: Date): number {
  const naissance = new Date(dateNaissance);
  let age = dateReference.getUTCFullYear() - naissance.getUTCFullYear();
  const anniversaireCetteAnnee = Date.UTC(dateReference.getUTCFullYear(), naissance.getUTCMonth(), naissance.getUTCDate());
  if (dateReference.getTime() < anniversaireCetteAnnee) age--;
  return age;
}

/**
 * Frais d'adhésion applicable à la création d'un compte : standard, sauf
 * personne seule dans la tranche d'âge senior à la date d'adhésion.
 */
export function fraisAdhesionSelonAge(
  formule: "Famille" | "Individuel",
  dateNaissance: string | null,
  dateAdhesion: Date,
  params: ParametresFraisAdhesion
): number {
  if (formule === "Individuel" && dateNaissance) {
    const age = ageAnnees(dateNaissance, dateAdhesion);
    if (age >= params.ageSeniorMin && age <= params.ageSeniorMax) return params.fraisAdhesionSenior;
  }
  return params.fraisAdhesionStandard;
}
