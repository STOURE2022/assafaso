/** Permanence mensuelle ASOFASO : dernier samedi du mois, 09h-18h (donnée officielle d'asofaso.fr). */
function dernierSamediDuMois(annee: number, moisIndex: number): Date {
  const dernierJour = new Date(annee, moisIndex + 1, 0);
  const jourSemaine = dernierJour.getDay();
  const diff = (jourSemaine + 1) % 7;
  dernierJour.setDate(dernierJour.getDate() - diff);
  return dernierJour;
}

export function prochainePermanence(maintenant = new Date()): Date {
  let candidate = dernierSamediDuMois(maintenant.getFullYear(), maintenant.getMonth());
  const finCandidate = new Date(candidate.getFullYear(), candidate.getMonth(), candidate.getDate(), 18, 0, 0);
  if (maintenant > finCandidate) {
    candidate = dernierSamediDuMois(maintenant.getFullYear(), maintenant.getMonth() + 1);
  }
  return candidate;
}

export function formatDatePermanence(date: Date): string {
  const formatted = date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}
