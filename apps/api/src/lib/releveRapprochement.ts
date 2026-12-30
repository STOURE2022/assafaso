import { and, eq, max } from "drizzle-orm";
import { comptes as comptesTable, createDb, paiements as paiementsTable, relevesLignes as relevesLignesTable } from "@asofaso/db";
import { moisAPayer, tarifDuCompte, type Formule, type ParametresTarifs } from "@asofaso/core";
import { assurerRecuPourPaiement } from "./recus";
import { notifierMembre } from "./notifications";
import type { Env } from "../types";

type Db = ReturnType<typeof createDb>;

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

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

/**
 * Un N° de compte (toujours 6 chiffres, 100000-999999 — voir comptes.ts) doit
 * apparaître isolé dans le libellé, jamais comme simple sous-chaîne : sinon un
 * IBAN ou une référence bancaire plus longue contenant par coïncidence ces 6
 * chiffres consécutifs déclencherait un faux rapprochement.
 */
function contientNumeroIsole(libelleNorm: string, numero: number): boolean {
  return new RegExp(`(?<!\\d)${numero}(?!\\d)`).test(libelleNorm);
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
    if (contientNumeroIsole(libelleNorm, compte.numero)) score += 60;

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

const SEUIL_SCORE_FAIBLE = 60;

/**
 * Renfort IA (Cloudflare Workers AI, modèle bge-m3 en mode "query vs
 * contexts") : compare le libellé de la ligne à "Nom Prénoms" de chaque
 * compte actif et renvoie un score de pertinence par candidat, trié du
 * meilleur au moins bon. Jamais appelé seul — seulement en renfort d'un
 * score déterministe faible (voir calculerSuggestionAvecIA ci-dessous).
 */
async function classerCandidatsParIA(
  ai: Pick<Env, "AI">["AI"],
  libelle: string,
  candidats: CandidatCompte[]
): Promise<Array<{ numero: number; score: number }>> {
  if (candidats.length === 0) return [];

  // Le type exact de retour dépend du mode d'appel (requête/contextes vs
  // simple embedding) et l'union générée par @cloudflare/workers-types ne se
  // laisse pas réduire proprement ici — on fige la forme documentée pour ce
  // mode précis (voir Ai_Cf_Baai_Bge_M3_Output_Query) plutôt que de se battre
  // avec l'union.
  const resultat = (await ai.run("@cf/baai/bge-m3", {
    query: libelle,
    contexts: candidats.map((cand) => ({ text: `${cand.nomPayeur} ${cand.prenomsPayeur}` })),
  })) as { response?: Array<{ id?: number; score?: number }> };

  const reponses = resultat.response ?? [];
  return reponses
    .filter((r): r is { id: number; score: number } => typeof r.id === "number" && typeof r.score === "number" && !!candidats[r.id])
    .map((r) => ({ numero: candidats[r.id]!.numero, score: r.score }))
    .sort((a, b) => b.score - a.score);
}

/**
 * Combine le score déterministe (toujours calculé, explicable, gratuit) et,
 * seulement s'il est faible ou absent, un renfort IA :
 * - l'IA confirme le candidat déterministe faible → score renforcé ;
 * - aucun candidat déterministe → le choix de l'IA est proposé, avec un
 *   score modéré (confiance plus faible qu'un signal déterministe) ;
 * - l'IA propose un candidat différent d'un candidat déterministe existant →
 *   on ignore l'IA et on garde le déterministe tel quel (ne jamais dégrader
 *   une suggestion déjà posée par le moteur par points).
 * Toute erreur ou indisponibilité de l'IA retombe silencieusement sur le
 * score déterministe seul — n'a jamais bloqué, et ne doit jamais bloquer,
 * l'import d'un relevé.
 */
export async function calculerSuggestionAvecIA(
  env: Pick<Env, "AI">,
  ligne: { libelle: string; montant: number },
  candidats: CandidatCompte[],
  params: ParametresTarifs,
  comptesAvecHistoriqueVirement: Set<number>
): Promise<{ numero: number; score: number; viaIA: boolean } | null> {
  const suggestionDeterministe = calculerSuggestion(ligne, candidats, params, comptesAvecHistoriqueVirement);
  if (suggestionDeterministe && suggestionDeterministe.score >= SEUIL_SCORE_FAIBLE) {
    return { ...suggestionDeterministe, viaIA: false };
  }

  try {
    const classement = await classerCandidatsParIA(env.AI, ligne.libelle, candidats);
    const meilleurIA = classement[0];
    if (!meilleurIA) return suggestionDeterministe ? { ...suggestionDeterministe, viaIA: false } : null;

    if (suggestionDeterministe) {
      if (suggestionDeterministe.numero === meilleurIA.numero) {
        return { numero: suggestionDeterministe.numero, score: Math.min(100, suggestionDeterministe.score + 20), viaIA: true };
      }
      return { ...suggestionDeterministe, viaIA: false };
    }

    return { numero: meilleurIA.numero, score: 45, viaIA: true };
  } catch {
    return suggestionDeterministe ? { ...suggestionDeterministe, viaIA: false } : null;
  }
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

    // Une déclaration de l'adhérent (section 5.6 bis) en attente de validation
    // pour ce compte/mois ne doit jamais donner lieu à un second paiement une
    // fois le virement retrouvé dans le relevé : on la valide à sa place
    // plutôt que d'en créer un nouveau (sinon le même versement réel est
    // compté deux fois — une fois "declare_membre", une fois "releve_bancaire").
    const enAttente = await db
      .select()
      .from(paiementsTable)
      .where(
        and(
          eq(paiementsTable.compteNumero, args.compteNumero),
          eq(paiementsTable.type, "Cotisation"),
          eq(paiementsTable.statut, "en_attente_validation")
        )
      );
    const enAttenteParMois = new Map(enAttente.map((p) => [p.moisConcerne, p]));

    for (const mois of moisAPayer(moisDepart, nbMois)) {
      const declarationEnAttente = enAttenteParMois.get(mois);
      if (declarationEnAttente) {
        await db
          .update(paiementsTable)
          .set({
            datePaiement: ligne.date,
            montant: montantParMois,
            mode: args.mode,
            statut: "valide",
            validePar: args.utilisateurId,
            releveLigneId: ligne.id,
          })
          .where(eq(paiementsTable.id, declarationEnAttente.id));
        await assurerRecuPourPaiement(env, db, declarationEnAttente.id, args.utilisateurId);
        await notifierMembre(
          db,
          env,
          args.compteNumero,
          "Paiement validé",
          `Votre déclaration de ${euros(montantParMois)} pour ${mois.slice(0, 7)} a été validée (virement retrouvé dans le relevé bancaire). Le reçu est disponible dans votre historique.`
        );
      } else {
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
      }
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
