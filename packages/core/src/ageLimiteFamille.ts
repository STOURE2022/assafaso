/**
 * Âge limite famille (règle ajoutée après le cahier des charges initial) :
 * quand le titulaire ou le conjoint d'un compte Famille atteint l'âge limite
 * configuré (`parametresAssociation.ageLimiteFamille`), l'administrateur peut
 * scinder le compte (voir `apps/api/src/routes/ageLimiteFamille.ts`). Module
 * pur : aucun accès réseau ni base de données.
 *
 * Calendrier : alerte 6 mois avant l'âge limite, puis 3 mois avant, puis
 * « âge atteint » à la date limite. Contrairement à `eligibiliteDependant.ts`,
 * aucun sursis ni exclusion automatique : la seule action possible est la
 * scission, décidée librement par l'administrateur, à tout moment.
 */

export type NiveauAlerteAgeLimiteFamille = "Aucune" | "Alerte6Mois" | "Alerte3Mois" | "AgeAtteint";

const ORDRE_ALERTE: NiveauAlerteAgeLimiteFamille[] = ["Aucune", "Alerte6Mois", "Alerte3Mois", "AgeAtteint"];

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

/** Date exacte de l'âge limite configuré, pour cette personne. */
export function dateLimiteAgeFamille(dateNaissance: string, ageLimiteAns: number): Date {
  return ajouterAnnees(new Date(dateNaissance), ageLimiteAns);
}

/**
 * Niveau d'alerte correspondant à la date du jour (sans tenir compte de ce
 * qui a déjà été notifié) : "Aucune" tant qu'on est à plus de 6 mois de
 * l'âge limite, puis les seuils successifs.
 */
export function niveauAlerteAgeFamilleDuJour(
  dateNaissance: string,
  maintenant: Date,
  ageLimiteAns: number
): NiveauAlerteAgeLimiteFamille {
  const limite = dateLimiteAgeFamille(dateNaissance, ageLimiteAns);
  if (maintenant >= limite) return "AgeAtteint";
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
export function prochainNiveauAAlerterAgeFamille(
  dateNaissance: string,
  maintenant: Date,
  dejaNotifie: NiveauAlerteAgeLimiteFamille,
  ageLimiteAns: number
): NiveauAlerteAgeLimiteFamille | null {
  const niveau = niveauAlerteAgeFamilleDuJour(dateNaissance, maintenant, ageLimiteAns);
  return ORDRE_ALERTE.indexOf(niveau) > ORDRE_ALERTE.indexOf(dejaNotifie) ? niveau : null;
}

/** Jours restants avant la date limite (négatif si déjà dépassée). */
export function joursAvantAgeLimiteFamille(dateNaissance: string, maintenant: Date, ageLimiteAns: number): number {
  return Math.round((dateLimiteAgeFamille(dateNaissance, ageLimiteAns).getTime() - maintenant.getTime()) / 86_400_000);
}
