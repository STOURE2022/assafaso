import { and, eq, max } from "drizzle-orm";
import { comptes as comptesTable, createDb, paiements as paiementsTable, relevesLignes as relevesLignesTable } from "@asofaso/db";
import { moisAPayer, tarifDuCompte, type Formule, type ParametresTarifs } from "@asofaso/core";
import { assurerRecuPourPaiement } from "./recus";
import type { Env } from "../types";

type Db = ReturnType<typeof createDb>;

/** IBAN (FR, ou autre pays : 2 lettres + 2 chiffres + 11 à 30 alphanumériques) : masqué à l'affichage (section 5.5). */
export function masquerIban(texte: string): string {
  return texte.replace(/\b([A-Z]{2}\d{2})[A-Z0-9]{9,27}([A-Z0-9]{4})\b/g, "$1…$2");
}

function normaliser(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase();
}

export interface CandidatCompte {
  numero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  formule: Formule;
}

/**
 * Moteur de suggestions (section 5.5) : libellé contenant le N° de compte ou
 * le nom du titulaire, montant multiple du tarif, historique de virements
 * déjà rapprochés pour ce compte. Score sur 100, aucune écriture — seulement
 * une proposition que le personnel valide ou corrige.
 */
export function calculerSuggestion(
  ligne: { libelle: string; montant: number },
  comptesActifs: CandidatCompte[],
  params: ParametresTarifs,
  comptesAvecHistoriqueVirement: Set<number>
): { numero: number; score: number } | null {
  if (ligne.montant <= 0) return null;
  const libelleNorm = normaliser(ligne.libelle);
  let meilleur: { numero: number; score: number } | null = null;

  for (const compte of comptesActifs) {
    let score = 0;
    if (libelleNorm.includes(String(compte.numero))) score += 60;

    const nomNorm = normaliser(compte.nomPayeur);
    const prenomsNorm = normaliser(compte.prenomsPayeur);
    if (nomNorm.length >= 3 && libelleNorm.includes(nomNorm)) score += 40;
    else if (prenomsNorm.length >= 3 && libelleNorm.includes(prenomsNorm)) score += 25;

    if (score === 0) continue;

    const tarif = tarifDuCompte({ formule: compte.formule } as Parameters<typeof tarifDuCompte>[0], params);
    if (tarif > 0 && ligne.montant % tarif === 0) {
      const nbMois = ligne.montant / tarif;
      if (nbMois >= 1 && nbMois <= 24) score += 30;
    }

    if (comptesAvecHistoriqueVirement.has(compte.numero)) score += 10;

    const scorePlafonne = Math.min(100, score);
    if (!meilleur || scorePlafonne > meilleur.score) meilleur = { numero: compte.numero, score: scorePlafonne };
  }

  return meilleur;
}

/**
 * Rapproche une ligne de relevé : crée le ou les paiements (un par mois si le
 * montant est un multiple exact du tarif, sinon un paiement unique), génère
 * les reçus, lie chaque paiement à la ligne (jamais l'inverse — une ligne peut
 * donner plusieurs paiements), puis marque la ligne « Rapprochée ».
 */
export async function rapprocherLigne(
  env: Env,
  db: Db,
  args: {
    ligneId: number;
    compteNumero: number;
    mode: "Virement" | "Wero" | "Cheque" | "Carte" | "Autre";
    utilisateurId: number | null;
    params: ParametresTarifs;
  }
): Promise<{ nbPaiementsCrees: number; moisConcernes: string[] }> {
  const ligne = (await db.select().from(relevesLignesTable).where(eq(relevesLignesTable.id, args.ligneId)).limit(1))[0];
  if (!ligne) throw new Error("Ligne de relevé introuvable.");
  if (ligne.statut === "Rapprochee") throw new Error("Cette ligne est déjà rapprochée.");

  const compte = (await db.select().from(comptesTable).where(eq(comptesTable.numero, args.compteNumero)).limit(1))[0];
  if (!compte) throw new Error("Compte introuvable.");

  const tarif = tarifDuCompte({ formule: compte.formule } as Parameters<typeof tarifDuCompte>[0], args.params);
  const nbMois = tarif > 0 && ligne.montant > 0 && ligne.montant % tarif === 0 ? Math.min(24, ligne.montant / tarif) : 0;

  const maintenant = new Date().toISOString();
  const moisConcernes: string[] = [];

  if (nbMois >= 1) {
    const dernier = (
      await db
        .select({ maxMois: max(paiementsTable.moisConcerne) })
        .from(paiementsTable)
        .where(and(eq(paiementsTable.compteNumero, args.compteNumero), eq(paiementsTable.type, "Cotisation"), eq(paiementsTable.statut, "valide")))
    )[0];
    const moisDepart = dernier?.maxMois ? moisAPayer(dernier.maxMois, 2)[1]! : compte.debutCotisation;
    const montantParMois = ligne.montant / nbMois;

    for (const mois of moisAPayer(moisDepart, nbMois)) {
      const insertion = await db
        .insert(paiementsTable)
        .values({
          compteNumero: args.compteNumero,
          datePaiement: ligne.date,
          type: "Cotisation",
          moisConcerne: mois,
          montant: montantParMois,
          mode: args.mode,
          origine: "releve_bancaire",
          statut: "valide",
          saisiPar: args.utilisateurId,
          validePar: args.utilisateurId,
          releveLigneId: ligne.id,
          creeLe: maintenant,
        })
        .returning({ id: paiementsTable.id });
      await assurerRecuPourPaiement(env, db, insertion[0]!.id, args.utilisateurId);
      moisConcernes.push(mois);
    }
  } else {
    const insertion = await db
      .insert(paiementsTable)
      .values({
        compteNumero: args.compteNumero,
        datePaiement: ligne.date,
        type: "Cotisation",
        moisConcerne: null,
        montant: ligne.montant,
        mode: args.mode,
        note: "Montant ne correspondant pas à un multiple exact du tarif — mois à ajuster si besoin.",
        origine: "releve_bancaire",
        statut: "valide",
        saisiPar: args.utilisateurId,
        validePar: args.utilisateurId,
        releveLigneId: ligne.id,
        creeLe: maintenant,
      })
      .returning({ id: paiementsTable.id });
    await assurerRecuPourPaiement(env, db, insertion[0]!.id, args.utilisateurId);
  }

  await db.update(relevesLignesTable).set({ statut: "Rapprochee" }).where(eq(relevesLignesTable.id, ligne.id));

  return { nbPaiementsCrees: Math.max(1, nbMois), moisConcernes };
}
