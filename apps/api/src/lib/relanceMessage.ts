function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

export interface ContexteMessage {
  prenom: string;
  nom: string;
  nomAssociation: string;
  moisRetard: number;
  resteTotal: number;
  dernierMoisRegle: string | null;
  numeroCompte: number;
  iban: string | null;
  numeroWero: string | null;
}

/** Balises : {PRENOM} {NOM} {ASSO} {DETAIL} {TOTAL} {DERNIER} {PAIEMENT} {LIEN_ESPACE} (section 5.2). */
export function construireMessage(modele: string, ctx: ContexteMessage): string {
  const moyensPaiement: string[] = [];
  if (ctx.iban) moyensPaiement.push(`virement (IBAN ${ctx.iban})`);
  if (ctx.numeroWero) moyensPaiement.push(`Wero au ${ctx.numeroWero}`);
  const paiement =
    (moyensPaiement.length > 0 ? moyensPaiement.join(" ou ") : "virement ou Wero") + `, en indiquant la référence N° ${ctx.numeroCompte}`;

  return modele
    .replaceAll("{PRENOM}", ctx.prenom)
    .replaceAll("{NOM}", ctx.nom)
    .replaceAll("{ASSO}", ctx.nomAssociation)
    .replaceAll("{DETAIL}", `${ctx.moisRetard} mois de retard`)
    .replaceAll("{TOTAL}", euros(ctx.resteTotal))
    .replaceAll("{DERNIER}", ctx.dernierMoisRegle ? ctx.dernierMoisRegle.slice(0, 7) : "aucun")
    .replaceAll("{PAIEMENT}", paiement)
    .replaceAll("{LIEN_ESPACE}", ""); // Espace membre non disponible avant la phase 2.
}
