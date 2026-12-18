import { and, eq, inArray, isNull } from "drizzle-orm";
import type { D1Database } from "@cloudflare/workers-types";
import {
  aRelancer,
  adhesionPayee,
  niveauRelance,
  prochainNiveauAAlerter,
  prochainNiveauAAlerterAgeFamille,
  resteAdhesion,
  type Compte,
  type NiveauAlerteAgeLimiteFamille,
  type NiveauAlerteEligibilite,
  type Paiement,
} from "@asofaso/core";
import {
  annonces as annoncesTable,
  annoncesDestinataires,
  comptes as comptesTable,
  createDb,
  notifications as notificationsTable,
  paiements as paiementsTable,
  parametresAssociation,
  personnes as personnesTable,
  preferencesNotification,
  relances as relancesTable,
  utilisateurs as utilisateursTable,
} from "@asofaso/db";
import type { Role } from "@asofaso/shared";
import { calculerDetailCompte } from "./detailCompte";
import { chargerParametresTarifs } from "./parametresTarifs";

type Db = ReturnType<typeof createDb>;

export type CategorieNotification =
  | "resume_quotidien"
  | "paiement_recu"
  | "espece_agee"
  | "compte_relancer"
  | "import_termine"
  | "ecart_remise"
  | "dependant_eligibilite"
  | "demande_personne"
  | "declaration_paiement"
  | "demande_coordonnees"
  | "demande_adhesion"
  | "age_limite_famille"
  | "recus_annuels"
  | "document_recu";

interface MetaCategorie {
  titre: string;
  libelleRoles: string;
  roles: Role[];
}

/**
 * Catégories fixées par le cahier des charges (maquettes M8) : le rôle éligible
 * à chacune est défini ici, pas en base — la préférence par utilisateur ne fait
 * que taire une catégorie à laquelle il a accès, jamais l'ouvrir à un rôle exclu.
 */
export const CATEGORIES: Record<CategorieNotification, MetaCategorie> = {
  resume_quotidien: {
    titre: "Résumé quotidien",
    libelleRoles: "Trésorier, Secrétaire, Comptable, Administrateur",
    roles: ["Administrateur", "Tresorier", "Secretaire", "Comptable"],
  },
  paiement_recu: {
    titre: "Paiement reçu",
    libelleRoles: "Trésorier, Comptable",
    roles: ["Tresorier", "Comptable"],
  },
  espece_agee: {
    titre: "Espèces en attente de remise depuis plus de 15 jours",
    libelleRoles: "Trésorier, Administrateur",
    roles: ["Administrateur", "Tresorier"],
  },
  compte_relancer: {
    titre: "Compte à relancer (nouveau niveau atteint)",
    libelleRoles: "Secrétaire, Trésorier, Administrateur",
    roles: ["Administrateur", "Tresorier", "Secretaire"],
  },
  import_termine: {
    titre: "Import terminé, avec anomalies à vérifier",
    libelleRoles: "Administrateur, Trésorier",
    roles: ["Administrateur", "Tresorier"],
  },
  ecart_remise: {
    titre: "Écart constaté sur une remise en banque",
    libelleRoles: "Trésorier, Administrateur",
    roles: ["Administrateur", "Tresorier"],
  },
  dependant_eligibilite: {
    titre: "Personne à charge approchant ou ayant atteint 21 ans",
    libelleRoles: "Administrateur, Trésorier, Secrétaire",
    roles: ["Administrateur", "Tresorier", "Secretaire"],
  },
  demande_personne: {
    titre: "Nouvelle demande d'ajout de personne à traiter",
    libelleRoles: "Administrateur, Trésorier, Secrétaire",
    roles: ["Administrateur", "Tresorier", "Secretaire"],
  },
  declaration_paiement: {
    titre: "Nouvelle déclaration de paiement à vérifier",
    libelleRoles: "Administrateur, Trésorier",
    roles: ["Administrateur", "Tresorier"],
  },
  demande_coordonnees: {
    titre: "Nouvelle demande de modification de coordonnées",
    libelleRoles: "Administrateur, Trésorier",
    roles: ["Administrateur", "Tresorier"],
  },
  demande_adhesion: {
    titre: "Nouvelle demande d'adhésion en ligne",
    libelleRoles: "Administrateur, Administrateur site web",
    roles: ["Administrateur", "admin_web"],
  },
  age_limite_famille: {
    titre: "Titulaire ou conjoint d'un compte Famille approchant ou ayant atteint l'âge limite",
    libelleRoles: "Administrateur, Trésorier, Secrétaire",
    roles: ["Administrateur", "Tresorier", "Secretaire"],
  },
  recus_annuels: {
    titre: "Reçus annuels de cotisations envoyés",
    libelleRoles: "Trésorier, Administrateur",
    roles: ["Administrateur", "Tresorier"],
  },
  document_recu: {
    titre: "Document demandé reçu d'un adhérent",
    libelleRoles: "Administrateur, Trésorier, Secrétaire",
    roles: ["Administrateur", "Tresorier", "Secretaire"],
  },
};

/**
 * Insère une notification pour chaque utilisateur actif éligible à la catégorie,
 * sauf s'il a explicitement désactivé « Dans l'app » pour celle-ci (par défaut :
 * activée). Jamais d'envoi à un rôle non listé dans CATEGORIES, quelle que soit
 * la préférence enregistrée.
 */
export async function notifierRole(
  db: Db,
  categorie: CategorieNotification,
  params: { titre: string; message?: string; lien?: string }
): Promise<number> {
  const meta = CATEGORIES[categorie];
  const utilisateursEligibles = (await db.select().from(utilisateursTable).where(eq(utilisateursTable.actif, true))).filter((u) =>
    meta.roles.includes(u.role)
  );
  if (utilisateursEligibles.length === 0) return 0;

  const preferences = await db
    .select()
    .from(preferencesNotification)
    .where(
      and(
        inArray(preferencesNotification.utilisateurId, utilisateursEligibles.map((u) => u.id)),
        eq(preferencesNotification.categorie, categorie)
      )
    );
  const desactivePar = new Set(preferences.filter((p) => !p.dansApp).map((p) => p.utilisateurId));

  const maintenant = new Date().toISOString();
  let nombre = 0;
  for (const u of utilisateursEligibles) {
    if (desactivePar.has(u.id)) continue;
    await db.insert(notificationsTable).values({
      utilisateurId: u.id,
      categorie,
      titre: params.titre,
      message: params.message ?? null,
      lien: params.lien ?? null,
      creeLe: maintenant,
    });
    nombre++;
  }
  return nombre;
}

/**
 * Alerte un adhérent dans son espace (canal "dans l'app" uniquement, jamais
 * d'e-mail ici) : réutilise l'infrastructure des messages groupés (section
 * 5.3), une annonce à un seul destinataire. Utilisé pour prévenir du résultat
 * d'une déclaration de paiement (validée ou refusée, section 5.6 bis).
 */
export async function notifierMembre(db: Db, compteNumero: number, titre: string, message: string): Promise<void> {
  const maintenant = new Date().toISOString();
  const insertion = await db
    .insert(annoncesTable)
    .values({
      titre,
      message,
      canalEmail: false,
      canalApp: true,
      filtreType: "Manuel",
      filtreResume: "Alerte automatique — déclaration de paiement",
      nbDestinataires: 1,
      nbExclus: 0,
      creePar: null,
      creeLe: maintenant,
    })
    .returning({ id: annoncesTable.id });
  await db.insert(annoncesDestinataires).values({
    annonceId: insertion[0]!.id,
    compteNumero,
    canal: "DansApp",
    statut: "Envoye",
    creeLe: maintenant,
  });
}

/**
 * Diffuse une alerte "DansApp" à tous les comptes actifs — réutilise
 * l'infrastructure des messages groupés (section 5.3), comme `notifierMembre`
 * mais pour toute l'association d'un coup (ex. nouvelle assemblée créée).
 */
export async function notifierTousMembresActifs(db: Db, titre: string, message: string): Promise<void> {
  const comptesActifs = await db.select({ numero: comptesTable.numero }).from(comptesTable).where(eq(comptesTable.statut, "Actif"));
  if (comptesActifs.length === 0) return;

  const maintenant = new Date().toISOString();
  const insertion = await db
    .insert(annoncesTable)
    .values({
      titre,
      message,
      canalEmail: false,
      canalApp: true,
      filtreType: "Manuel",
      filtreResume: "Alerte automatique — tous les comptes actifs",
      nbDestinataires: comptesActifs.length,
      nbExclus: 0,
      creePar: null,
      creeLe: maintenant,
    })
    .returning({ id: annoncesTable.id });
  const annonceId = insertion[0]!.id;

  for (const compte of comptesActifs) {
    await db.insert(annoncesDestinataires).values({
      annonceId,
      compteNumero: compte.numero,
      canal: "DansApp",
      statut: "Envoye",
      creeLe: maintenant,
    });
  }
}

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

/**
 * Calcule le résumé quotidien (section 4 : « que dois-je faire aujourd'hui »),
 * détecte les comptes passés à un niveau de relance supérieur depuis la
 * dernière exécution, et notifie chaque catégorie concernée. Idempotent dans
 * la mesure où `dernierNiveauNotifie` n'avance qu'une fois par exécution — relancer
 * plusieurs fois le même jour ne renotifie pas un niveau déjà signalé.
 */
/**
 * Éligibilité des personnes à charge à 21 ans (règle ajoutée après coup) :
 * notifie le personnel et le compte parent (dans l'app) à chaque nouveau
 * seuil franchi (6 mois, 3 mois, puis « non éligible » à 21 ans), sans
 * jamais redescendre ni renotifier un seuil déjà signalé. Les décisions de
 * l'administration (sursis, régularisation, exclusion) se prennent ensuite
 * depuis l'écran dédié — cette fonction ne fait que détecter et alerter.
 */
export async function verifierEligibiliteDependants(db: Db): Promise<number> {
  const maintenant = new Date();
  // Seuls les enfants sont visés : un conjoint ou un parent à charge peut
  // légitimement avoir plus de 21 ans sans que la règle ne s'applique.
  const dependants = (await db.select().from(personnesTable)).filter(
    (p) =>
      p.role === "Personne à charge" &&
      p.lienParente === "Enfant" &&
      !!p.dateNaissance &&
      p.statutEligibiliteDependant !== "Regularisee" &&
      p.statutEligibiliteDependant !== "Exclue"
  );

  let nbAlertes = 0;
  for (const p of dependants) {
    const niveau = prochainNiveauAAlerter(p.dateNaissance!, maintenant, p.derniereAlerteEligibilite as NiveauAlerteEligibilite);
    if (!niveau) continue;

    const maj: Record<string, unknown> = { derniereAlerteEligibilite: niveau };
    if (niveau === "NonEligible") maj.statutEligibiliteDependant = "NonEligible";
    await db.update(personnesTable).set(maj).where(eq(personnesTable.id, p.id));

    const suite =
      niveau === "Alerte6Mois"
        ? "atteindra 21 ans dans environ 6 mois"
        : niveau === "Alerte3Mois"
          ? "atteindra 21 ans dans environ 3 mois"
          : "a atteint 21 ans et n'est plus éligible comme personne à charge sans décision de l'administration";
    const titre = `${p.prenom} ${p.nom} ${niveau === "NonEligible" ? "a atteint 21 ans" : "approche de 21 ans"}`;
    const message = `Compte N° ${p.compteNumero} — ${p.prenom} ${p.nom} ${suite}.`;

    await notifierRole(db, "dependant_eligibilite", { titre, message, lien: `/comptes/${p.compteNumero}` });

    // Alerte au parent, dans son espace adhérent (réutilise l'infrastructure des messages groupés, section 5.3).
    const maintenantIso = maintenant.toISOString();
    const insertionAnnonce = await db
      .insert(annoncesTable)
      .values({
        titre,
        message: `${p.prenom} ${p.nom} ${suite}. Contactez le secrétariat pour toute question.`,
        canalEmail: false,
        canalApp: true,
        filtreType: "Manuel",
        filtreResume: "Alerte automatique — éligibilité personne à charge (21 ans)",
        nbDestinataires: 1,
        nbExclus: 0,
        creePar: null,
        creeLe: maintenantIso,
      })
      .returning({ id: annoncesTable.id });
    await db.insert(annoncesDestinataires).values({
      annonceId: insertionAnnonce[0]!.id,
      compteNumero: p.compteNumero,
      canal: "DansApp",
      statut: "Envoye",
      creeLe: maintenantIso,
    });

    nbAlertes++;
  }

  return nbAlertes;
}

/**
 * Âge limite famille (règle ajoutée après coup) : notifie le personnel et
 * l'adhérent concerné à chaque nouveau seuil franchi (6 mois, 3 mois, puis
 * « âge atteint ») pour le titulaire ou le conjoint d'un compte Famille
 * actif. Ne déclenche jamais la scission elle-même : seule une décision
 * explicite de l'administrateur, depuis l'écran dédié, peut faire passer la
 * personne en compte individuel (voir routes/ageLimiteFamille.ts).
 */
export async function verifierAgeLimiteFamille(db: Db, ageLimiteFamilleAns: number): Promise<number> {
  const maintenant = new Date();

  const lignesComptesFamille = await db
    .select({ numero: comptesTable.numero })
    .from(comptesTable)
    .where(and(eq(comptesTable.formule, "Famille"), eq(comptesTable.statut, "Actif")));
  const comptesFamilleActifs = new Set(lignesComptesFamille.map((c) => c.numero));

  const personnesCouple = (await db.select().from(personnesTable)).filter(
    (p) => comptesFamilleActifs.has(p.compteNumero) && !!p.dateNaissance && (p.role === "Titulaire" || p.lienParente === "Conjoint")
  );

  let nbAlertes = 0;
  for (const p of personnesCouple) {
    const niveau = prochainNiveauAAlerterAgeFamille(
      p.dateNaissance!,
      maintenant,
      p.derniereAlerteAgeLimiteFamille as NiveauAlerteAgeLimiteFamille,
      ageLimiteFamilleAns
    );
    if (!niveau) continue;

    await db.update(personnesTable).set({ derniereAlerteAgeLimiteFamille: niveau }).where(eq(personnesTable.id, p.id));

    const suite =
      niveau === "Alerte6Mois"
        ? `atteindra ${ageLimiteFamilleAns} ans dans environ 6 mois`
        : niveau === "Alerte3Mois"
          ? `atteindra ${ageLimiteFamilleAns} ans dans environ 3 mois`
          : `a atteint ${ageLimiteFamilleAns} ans`;
    const titre = `${p.prenom} ${p.nom} ${niveau === "AgeAtteint" ? `a atteint ${ageLimiteFamilleAns} ans` : `approche de ${ageLimiteFamilleAns} ans`}`;
    const message = `Compte N° ${p.compteNumero} — ${p.prenom} ${p.nom} ${suite}. Le compte peut être scindé en compte individuel depuis l'écran « Âge limite famille ».`;

    await notifierRole(db, "age_limite_famille", { titre, message, lien: `/comptes/${p.compteNumero}` });

    // Alerte à l'adhérent, dans son espace (réutilise l'infrastructure des messages groupés, section 5.3).
    const maintenantIso = maintenant.toISOString();
    const insertionAnnonce = await db
      .insert(annoncesTable)
      .values({
        titre,
        message: `${p.prenom} ${p.nom} ${suite}. Contactez le secrétariat pour toute question sur votre formule.`,
        canalEmail: false,
        canalApp: true,
        filtreType: "Manuel",
        filtreResume: "Alerte automatique — âge limite famille",
        nbDestinataires: 1,
        nbExclus: 0,
        creePar: null,
        creeLe: maintenantIso,
      })
      .returning({ id: annoncesTable.id });
    await db.insert(annoncesDestinataires).values({
      annonceId: insertionAnnonce[0]!.id,
      compteNumero: p.compteNumero,
      canal: "DansApp",
      statut: "Envoye",
      creeLe: maintenantIso,
    });

    nbAlertes++;
  }

  return nbAlertes;
}

/**
 * Resynchronise `dernierNiveauNotifie` pour un seul compte, juste après un
 * changement de statut de paiement (validation, refus ou annulation d'une
 * déclaration de l'adhérent) : sans ça, ce champ — utilisé entre autres par le
 * compteur de relances de la barre de navigation — resterait figé jusqu'au
 * prochain passage du résumé quotidien (une fois par jour).
 */
export async function recalculerNiveauRelance(db: Db, d1: D1Database, compteNumero: number): Promise<void> {
  const ligne = (await db.select().from(comptesTable).where(eq(comptesTable.numero, compteNumero)).limit(1))[0];
  if (!ligne || ligne.statut !== "Actif") return;

  const { params, jourLimite } = await chargerParametresTarifs(d1);
  const paiementsBruts = await db.select().from(paiementsTable).where(eq(paiementsTable.compteNumero, compteNumero));
  const mesPaiements: Paiement[] = paiementsBruts.map((p) => ({
    compteNumero: p.compteNumero,
    type: p.type,
    moisConcerne: p.moisConcerne,
    montant: p.montant,
    statut: p.statut,
  }));

  const compte: Compte = {
    numero: ligne.numero,
    formule: ligne.formule,
    statut: ligne.statut,
    debutCotisation: ligne.debutCotisation,
    finCotisation: ligne.finCotisation,
    fraisAdhesionDus: ligne.fraisAdhesionDus,
  };
  const detail = calculerDetailCompte(compte, mesPaiements, params, new Date(), jourLimite);
  const resteAdh = resteAdhesion(compte.fraisAdhesionDus, adhesionPayee(mesPaiements, compte.numero));
  const niveau = niveauRelance(compte, detail.moisRetard, resteAdh, params.seuils);

  if (niveau !== ligne.dernierNiveauNotifie) {
    await db.update(comptesTable).set({ dernierNiveauNotifie: niveau }).where(eq(comptesTable.numero, compteNumero));
  }
}

export async function genererResumeQuotidien(db: Db, d1: D1Database): Promise<{
  comptesARelancer: number;
  niveauxAtteints: number[];
  remisesADeposer: number;
  especesAgees: number;
  alertesEligibiliteDependants: number;
  alertesAgeLimiteFamille: number;
}> {
  const { params, jourLimite } = await chargerParametresTarifs(d1);
  const param = (await db.select().from(parametresAssociation).where(eq(parametresAssociation.id, 1)).limit(1))[0];
  const maintenant = new Date();

  const lignesComptes = await db.select().from(comptesTable);
  const comptesActifs = lignesComptes.filter((c) => c.statut === "Actif");
  const lignesPaiements = await db.select().from(paiementsTable);
  const lignesRelances = await db.select().from(relancesTable);

  const paiementsParCompte = new Map<number, Paiement[]>();
  for (const p of lignesPaiements) {
    const liste = paiementsParCompte.get(p.compteNumero) ?? [];
    liste.push({ compteNumero: p.compteNumero, type: p.type, moisConcerne: p.moisConcerne, montant: p.montant, statut: p.statut });
    paiementsParCompte.set(p.compteNumero, liste);
  }
  const derniereRelanceParCompte = new Map<number, Date>();
  for (const r of lignesRelances) {
    const existante = derniereRelanceParCompte.get(r.compteNumero);
    const date = new Date(r.date);
    if (!existante || date > existante) derniereRelanceParCompte.set(r.compteNumero, date);
  }

  let comptesARelancer = 0;
  const niveauxAtteints: Array<{ numero: number; niveau: number }> = [];

  for (const ligne of comptesActifs) {
    const compte: Compte = {
      numero: ligne.numero,
      formule: ligne.formule,
      statut: ligne.statut,
      debutCotisation: ligne.debutCotisation,
      finCotisation: ligne.finCotisation,
      fraisAdhesionDus: ligne.fraisAdhesionDus,
    };
    const mesPaiements = paiementsParCompte.get(compte.numero) ?? [];
    const detail = calculerDetailCompte(compte, mesPaiements, params, maintenant, jourLimite);
    const resteAdh = resteAdhesion(compte.fraisAdhesionDus, adhesionPayee(mesPaiements, compte.numero));
    const niveau = niveauRelance(compte, detail.moisRetard, resteAdh, params.seuils);

    if (niveau > ligne.dernierNiveauNotifie && niveau >= 1) {
      niveauxAtteints.push({ numero: ligne.numero, niveau });
    }
    if (niveau !== ligne.dernierNiveauNotifie) {
      await db.update(comptesTable).set({ dernierNiveauNotifie: niveau }).where(eq(comptesTable.numero, ligne.numero));
    }

    if (niveau >= 1) {
      const derniereRelance = derniereRelanceParCompte.get(compte.numero) ?? null;
      if (aRelancer(niveau, derniereRelance, param?.delaiMinRelanceJours ?? 14, maintenant)) comptesARelancer++;
    }
  }

  const especes = await db
    .select({ remiseId: paiementsTable.remiseId, creeLe: paiementsTable.creeLe, montant: paiementsTable.montant })
    .from(paiementsTable)
    .where(and(eq(paiementsTable.mode, "Especes"), eq(paiementsTable.statut, "valide"), isNull(paiementsTable.remiseId)));
  const remisesADeposer = especes.length;
  const lignesAgees = especes.filter((e) => (maintenant.getTime() - new Date(e.creeLe).getTime()) / (1000 * 60 * 60 * 24) > 15);
  const especesAgees = lignesAgees.length;
  const montantAge = lignesAgees.reduce((s, e) => s + e.montant, 0);

  if (comptesARelancer > 0 || remisesADeposer > 0) {
    const segments: string[] = [];
    if (comptesARelancer > 0) segments.push(`${comptesARelancer} compte(s) à relancer`);
    if (remisesADeposer > 0) segments.push(`${remisesADeposer} remise(s) à déposer`);
    await notifierRole(db, "resume_quotidien", {
      titre: "Résumé du jour",
      message: segments.join(", ") + ".",
      lien: "/relances",
    });
  }

  if (niveauxAtteints.length > 0) {
    const liste = niveauxAtteints
      .slice(0, 3)
      .map((n) => `N° ${n.numero} (niveau ${n.niveau})`)
      .join(", ");
    const reste = niveauxAtteints.length > 3 ? `, et ${niveauxAtteints.length - 3} autre(s)` : "";
    await notifierRole(db, "compte_relancer", {
      titre: `${niveauxAtteints.length} compte(s) ont atteint un niveau de relance supérieur`,
      message: `${liste}${reste}.`,
      lien: "/relances",
    });
  }

  if (especesAgees > 0) {
    await notifierRole(db, "espece_agee", {
      titre: "Espèces en attente de remise",
      message: `${especesAgees} paiement(s) en espèces attendent une remise en banque depuis plus de 15 jours, pour un total de ${euros(montantAge)}.`,
      lien: "/caisse",
    });
  }

  const alertesEligibiliteDependants = await verifierEligibiliteDependants(db);
  const alertesAgeLimiteFamille = await verifierAgeLimiteFamille(db, param?.ageLimiteFamille ?? 65);

  return {
    comptesARelancer,
    niveauxAtteints: niveauxAtteints.map((n) => n.niveau),
    remisesADeposer,
    especesAgees,
    alertesEligibiliteDependants,
    alertesAgeLimiteFamille,
  };
}
