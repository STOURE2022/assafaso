/**
 * Utilitaires de mois, au format "AAAA-MM-01" (premier du mois, UTC).
 * Aucune dépendance à la date du jour : toute date de référence est un paramètre.
 */
export type MoisISO = string;

export function toMonthStart(d: Date): MoisISO {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
}

export function parseMonth(mois: MoisISO): { year: number; month: number } {
  const [y, m] = mois.split("-").map(Number);
  return { year: y as number, month: m as number };
}

export function monthIndex(mois: MoisISO): number {
  const { year, month } = parseMonth(mois);
  return year * 12 + (month - 1);
}

export function addMonths(mois: MoisISO, n: number): MoisISO {
  const idx = monthIndex(mois) + n;
  const year = Math.floor(idx / 12);
  const month = (idx % 12) + 1;
  return `${year}-${String(month).padStart(2, "0")}-01`;
}

export function monthsBetweenInclusive(start: MoisISO, end: MoisISO): number {
  return Math.max(0, monthIndex(end) - monthIndex(start) + 1);
}

export function maxMonth(a: MoisISO, b: MoisISO): MoisISO {
  return monthIndex(a) >= monthIndex(b) ? a : b;
}

export function minMonth(a: MoisISO, b: MoisISO): MoisISO {
  return monthIndex(a) <= monthIndex(b) ? a : b;
}

/**
 * Mois de référence (section 4) : si le jour de la date de référence est
 * >= jour limite, le mois courant ; sinon, le mois précédent.
 */
export function moisReference(dateRef: Date, jourLimite: number): MoisISO {
  const jour = dateRef.getUTCDate();
  const moisCourant = toMonthStart(dateRef);
  return jour >= jourLimite ? moisCourant : addMonths(moisCourant, -1);
}

export function moisAPayer(moisDepart: MoisISO, nombreMois: number): MoisISO[] {
  const result: MoisISO[] = [];
  for (let i = 0; i < nombreMois; i++) result.push(addMonths(moisDepart, i));
  return result;
}
