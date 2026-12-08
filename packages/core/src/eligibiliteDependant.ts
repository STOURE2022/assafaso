/**
 * Éligibilité des personnes à charge à 21 ans — règle ajoutée après le cahier
 * des charges initial. Module pur : aucun accès réseau ni base de données.
 *
 * Calendrier : alerte 6 mois avant les 21 ans, puis 3 mois avant, puis
 * « non éligible » à la date des 21 ans. Le sursis (6 mois) et la décision
 * finale (régularisation / exclusion) sont des actions de l'administration,
 * pas calculées ici — seul le niveau d'alerte à notifier l'est.
 */

export type StatutEligibiliteDependant = "Eligible" | "NonEligible" | "SursisAccorde" | "Regularisee" | "Exclue";
export type NiveauAlerteEligibilite = "Aucune" | "Alerte6Mois" | "Alerte3Mois" | "NonEligible";

export const AGE_LIMITE_DEPENDANT_ANS = 21;
export const SURSIS_DEPENDANT_MOIS = 6;

const ORDRE_ALERTE: NiveauAlerteEligibilite[] = ["Aucune", "Alerte6Mois", "Alerte3Mois", "NonEligible"];

function ajouterMois(date: Date, mois: number): Date {
  const d = new Date(date.getTime());
  d.setUTCMonth(d.getUTCMonth() + mois);
  return d;
}

function ajouterAnnees(date: Date, annees: number): Date {
  const d = new Date(date.getTime());
  d.setUTCFullYear(d.getUTCFullYear() + annees);
  return d;
}

/** Date exacte des 21 ans (ou de l'âge limite configuré) de la personne. */
export function dateLimiteEligibilite(dateNaissance: string): Date {
  return ajouterAnnees(new Date(dateNaissance), AGE_LIMITE_DEPENDANT_ANS);
}

/** Date jusqu'à laquelle un sursis accordé aujourd'hui court. */
export function dateFinSursis(maintenant: Date): Date {
  return ajouterMois(maintenant, SURSIS_DEPENDANT_MOIS);
}

/**
 * Niveau d'alerte correspondant à la date du jour (sans tenir compte de ce
 * qui a déjà été notifié) : "Aucune" tant qu'on est à plus de 6 mois des 21
 * ans, puis les seuils successifs.
 */
export function niveauAlerteDuJour(dateNaissance: string, maintenant: Date): NiveauAlerteEligibilite {
  const limite = dateLimiteEligibilite(dateNaissance);
  if (maintenant >= limite) return "NonEligible";
  if (maintenant >= ajouterMois(limite, -3)) return "Alerte3Mois";
  if (maintenant >= ajouterMois(limite, -6)) return "Alerte6Mois";
  return "Aucune";
}

/**
 * Renvoie le niveau à notifier aujourd'hui s'il est plus avancé que le
 * dernier notifié (jamais redescendu), sinon `null` — pour ne notifier
 * qu'une fois chaque franchissement de seuil, même si la tâche tourne
 * plusieurs fois le même jour ou qu'un seuil a été manqué (ex. import).
 */
export function prochainNiveauAAlerter(
  dateNaissance: string,
  maintenant: Date,
  dejaNotifie: NiveauAlerteEligibilite
): NiveauAlerteEligibilite | null {
  const niveau = niveauAlerteDuJour(dateNaissance, maintenant);
  return ORDRE_ALERTE.indexOf(niveau) > ORDRE_ALERTE.indexOf(dejaNotifie) ? niveau : null;
}

/** Jours restants avant la date limite (négatif si déjà dépassée). */
export function joursAvantLimite(dateNaissance: string, maintenant: Date): number {
  return Math.round((dateLimiteEligibilite(dateNaissance).getTime() - maintenant.getTime()) / 86_400_000);
}
