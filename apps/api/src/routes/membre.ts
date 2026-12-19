import type { Context } from "hono";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import {
  annoncesDestinataires,
  annonces as annoncesTable,
  assemblees,
  comptes as comptesTable,
  createDb,
  demandesCoordonnees,
  demandesDocuments,
  demandesPersonnes,
  paiements as paiementsTable,
  parametresAssociation,
  personnes as personnesTable,
  recus as recusTable,
  sessionsMembre,
} from "@asofaso/db";
import { and, asc, desc, eq, gte, max } from "drizzle-orm";
import { genererJeton, hacherMotDePasse, verifierMotDePasse } from "../lib/crypto";
import { consignerAudit } from "../lib/audit";
import { notifierRole } from "../lib/notifications";
import { enregistrerAbonnementPush, supprimerAbonnementPush, type AbonnementPush } from "../lib/push";
import { chargerParametresTarifs } from "../lib/parametresTarifs";
import { calculerDetailCompte } from "../lib/detailCompte";
import { SESSION_MEMBRE_COOKIE } from "../middleware/sessionMembre";
import { moisAPayer, tarifDuCompte } from "@asofaso/core";
import type { Compte, Paiement } from "@asofaso/core";
import type { Env, Variables } from "../types";

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

const membre = new Hono<{ Bindings: Env; Variables: Variables }>();

const DUREE_SESSION_MS = 12 * 60 * 60 * 1000;
const DUREE_VERROU_MS = 15 * 60 * 1000;
const TENTATIVES_MAX = 5;
const MOT_DE_PASSE_LONGUEUR_MIN = 6;

async function ouvrirSessionMembre(c: Context<{ Bindings: Env; Variables: Variables }>, compteNumero: number) {
  const db = createDb(c.env.DB);
  const maintenant = new Date();
  const jeton = genererJeton();
  await db.insert(sessionsMembre).values({
    id: jeton,
    compteNumero,
    expireLe: new Date(maintenant.getTime() + DUREE_SESSION_MS).toISOString(),
    creeLe: maintenant.toISOString(),
  });
  setCookie(c, SESSION_MEMBRE_COOKIE, jeton, {
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
    path: "/",
    maxAge: DUREE_SESSION_MS / 1000,
  });
}

/**
 * Connexion par N° de compte + mot de passe (remplace le lien à usage unique
 * par e-mail, jugé trop compliqué pour une partie des adhérents). Message
 * d'erreur volontairement générique (compte inconnu, accès non activé ou mot
 * de passe incorrect) pour ne jamais révéler lequel de ces cas s'applique.
 * Verrouillage temporaire après plusieurs échecs, comme pour le personnel.
 */
membre.post("/connexion", async (c) => {
  const body = await c.req.json<{ numero?: string; motDePasse?: string }>().catch(() => ({}) as { numero?: string; motDePasse?: string });
  const numero = Number((body.numero ?? "").toString().trim());
  const motDePasse = body.motDePasse ?? "";
  const erreurGenerique = { erreur: "Numéro de compte ou mot de passe incorrect." } as const;

  if (!Number.isInteger(numero) || !motDePasse) return c.json(erreurGenerique, 401);

  const db = createDb(c.env.DB);
  const ligne = (await db.select().from(comptesTable).where(eq(comptesTable.numero, numero)).limit(1))[0];
  if (!ligne || !ligne.motDePasseHache) return c.json(erreurGenerique, 401);

  const maintenant = new Date();
  if (ligne.verrouMembreJusqua && ligne.verrouMembreJusqua > maintenant.toISOString()) {
    return c.json({ erreur: "Trop de tentatives. Réessayez plus tard ou contactez le secrétariat." }, 429);
  }

  const motDePasseValide = await verifierMotDePasse(motDePasse, ligne.motDePasseHache);
  if (!motDePasseValide) {
    const tentatives = ligne.tentativesConnexionMembre + 1;
    const verrou = tentatives >= TENTATIVES_MAX ? new Date(maintenant.getTime() + DUREE_VERROU_MS).toISOString() : null;
    await db
      .update(comptesTable)
      .set({ tentativesConnexionMembre: verrou ? 0 : tentatives, verrouMembreJusqua: verrou })
      .where(eq(comptesTable.numero, numero));
    return c.json(erreurGenerique, 401);
  }

  await db.update(comptesTable).set({ tentativesConnexionMembre: 0, verrouMembreJusqua: null }).where(eq(comptesTable.numero, numero));
  await ouvrirSessionMembre(c, numero);
  await consignerAudit(c.env.DB, { utilisateurId: null, action: "membre.connexion", cible: `compte:${numero}` });

  return c.json({ ok: true });
});

/**
 * Création d'accès en libre-service : l'adhérent prouve qu'il connaît le N°
 * de compte ET le nom de famille du titulaire, puis choisit son mot de passe.
 * Contrairement à /connexion, cette route n'a pas vocation anti-énumération :
 * il faut indiquer explicitement si le compte est introuvable ou si un accès
 * existe déjà (le mot de passe n'est jamais révélé, seul l'état l'est).
 */
membre.post("/creer-acces", async (c) => {
  const body = await c.req
    .json<{ numero?: string; nom?: string; motDePasse?: string }>()
    .catch(() => ({}) as { numero?: string; nom?: string; motDePasse?: string });

  const numero = Number((body.numero ?? "").toString().trim());
  const nom = (body.nom ?? "").trim();
  const motDePasse = body.motDePasse ?? "";

  if (!Number.isInteger(numero) || !nom || !motDePasse) {
    return c.json({ erreur: "Merci de renseigner le N° de compte, le nom et un mot de passe." }, 400);
  }
  if (motDePasse.length < MOT_DE_PASSE_LONGUEUR_MIN) {
    return c.json({ erreur: `Le mot de passe doit comporter au moins ${MOT_DE_PASSE_LONGUEUR_MIN} caractères.` }, 400);
  }

  const db = createDb(c.env.DB);
  const ligne = (await db.select().from(comptesTable).where(eq(comptesTable.numero, numero)).limit(1))[0];
  if (!ligne || ligne.nomPayeur.trim().toLowerCase() !== nom.toLowerCase()) {
    return c.json({ erreur: "Numéro de compte ou nom introuvable. Vérifiez vos informations ou contactez le secrétariat." }, 404);
  }

  if (ligne.motDePasseHache) {
    return c.json({ erreur: "Un accès est déjà activé pour ce compte.", dejaActif: true }, 409);
  }

  const motDePasseHache = await hacherMotDePasse(motDePasse);
  await db.update(comptesTable).set({ motDePasseHache }).where(eq(comptesTable.numero, numero));
  await consignerAudit(c.env.DB, { utilisateurId: null, action: "membre.creer_acces", cible: `compte:${numero}` });

  await ouvrirSessionMembre(c, numero);
  return c.json({ ok: true });
});

function assainirNomFichier(nom: string): string {
  const base = nom.replace(/[^a-zA-Z0-9.-]/g, "_");
  return base.slice(-100) || "document";
}

/**
 * Proposition d'un membre de la famille (jalon M16) : réservée aux comptes en
 * formule "Famille". Ne crée jamais directement une ligne `personnes` — la
 * demande reste "EnAttente" jusqu'à validation par le personnel habilité
 * (domaine "demandes_personnes"). Un refus n'empêche pas une nouvelle demande.
 */
membre.post("/demandes-personnes", async (c) => {
  const session = c.get("membre");
  if (!session) return c.json({ erreur: "Connexion requise." }, 401);
  if (session.formule !== "Famille") {
    return c.json({ erreur: "Seuls les comptes en formule Famille peuvent proposer un membre de la famille." }, 403);
  }

  const body = await c.req.parseBody();
  const nom = String(body.nom ?? "").trim();
  const prenom = String(body.prenom ?? "").trim();
  if (!nom || !prenom) return c.json({ erreur: "Nom et prénom sont requis." }, 400);

  const sexe = body.sexe ? String(body.sexe).trim() || null : null;
  const dateNaissance = body.dateNaissance ? String(body.dateNaissance).trim() || null : null;
  const pays = body.pays ? String(body.pays).trim() || null : null;

  const LIENS_PARENTE = ["Enfant", "Conjoint", "Parent", "Autre"] as const;
  const lienParenteBrut = String(body.lienParente ?? "").trim();
  if (!LIENS_PARENTE.includes(lienParenteBrut as (typeof LIENS_PARENTE)[number])) {
    return c.json({ erreur: "Le lien de parenté (enfant, conjoint, parent, autre) est requis." }, 400);
  }
  const lienParente = lienParenteBrut as (typeof LIENS_PARENTE)[number];

  const db = createDb(c.env.DB);
  let documentCheminR2: string | null = null;
  let documentNomOriginal: string | null = null;

  const fichier = body.document;
  if (fichier instanceof File && fichier.size > 0) {
    documentNomOriginal = fichier.name;
    documentCheminR2 = `demandes-personnes/${session.compteNumero}/${Date.now()}-${assainirNomFichier(fichier.name)}`;
    // Type MIME conservé (métadonnée R2) : permet un aperçu dans le navigateur
    // (image/PDF affichés en ligne) plutôt qu'un téléchargement systématique.
    await c.env.DOCUMENTS.put(documentCheminR2, await fichier.arrayBuffer(), { httpMetadata: { contentType: fichier.type || undefined } });
  }

  const maintenant = new Date().toISOString();
  await db.insert(demandesPersonnes).values({
    compteNumero: session.compteNumero,
    nom,
    prenom,
    sexe,
    dateNaissance,
    pays,
    lienParente,
    documentCheminR2,
    documentNomOriginal,
    statut: "EnAttente",
    creeLe: maintenant,
  });

  await consignerAudit(c.env.DB, {
    utilisateurId: null,
    action: "membre.demande_personne",
    cible: `compte:${session.compteNumero}`,
    details: { nom, prenom },
  });

  await notifierRole(db, c.env, "demande_personne", {
    titre: "Nouvelle demande d'ajout de personne",
    message: `Compte N° ${session.compteNumero} propose d'ajouter ${prenom} ${nom}.`,
    lien: "/demandes-personnes",
  });

  return c.json({ ok: true }, 201);
});

/**
 * Envoi (ou remplacement) du document demandé par le secrétariat (section
 * 5.3 bis) : `statut` passe à "Recu" mais peut être renvoyé plusieurs fois —
 * un nouvel envoi écrase simplement le précédent, jamais de double demande.
 */
membre.post("/demandes-documents/:id/envoyer", async (c) => {
  const session = c.get("membre");
  if (!session) return c.json({ erreur: "Connexion requise." }, 401);

  const id = Number(c.req.param("id"));
  const db = createDb(c.env.DB);
  const demande = (await db.select().from(demandesDocuments).where(eq(demandesDocuments.id, id)).limit(1))[0];
  if (!demande || demande.compteNumero !== session.compteNumero) return c.json({ erreur: "Demande introuvable." }, 404);

  const body = await c.req.parseBody();
  const fichier = body.fichier;
  if (!(fichier instanceof File) || fichier.size === 0) return c.json({ erreur: "Fichier requis." }, 400);

  const documentCheminR2 = `demandes-documents/${session.compteNumero}/${Date.now()}-${assainirNomFichier(fichier.name)}`;
  const typeMime = fichier.type || "application/octet-stream";
  await c.env.DOCUMENTS.put(documentCheminR2, await fichier.arrayBuffer(), { httpMetadata: { contentType: typeMime } });

  const maintenant = new Date().toISOString();
  await db
    .update(demandesDocuments)
    .set({
      statut: "Recu",
      documentCheminR2,
      documentNomOriginal: fichier.name,
      documentTypeMime: typeMime,
      documentTailleOctets: fichier.size,
      motifRefus: null,
      recuLe: maintenant,
      traiteLe: null,
      traiteParUtilisateurId: null,
    })
    .where(eq(demandesDocuments.id, id));

  await consignerAudit(c.env.DB, {
    utilisateurId: null,
    action: "membre.demande_document_envoyer",
    cible: `compte:${session.compteNumero}`,
    details: { demandeId: id, libelle: demande.libelle },
  });

  await notifierRole(db, c.env, "document_recu", {
    titre: "Document demandé reçu",
    message: `Compte N° ${session.compteNumero} a envoyé le document demandé : ${demande.libelle}.`,
    lien: `/comptes/${session.compteNumero}`,
  });

  return c.json({ ok: true });
});

membre.get("/demandes-documents/:id/document", async (c) => {
  const session = c.get("membre");
  if (!session) return c.json({ erreur: "Connexion requise." }, 401);

  const id = Number(c.req.param("id"));
  const db = createDb(c.env.DB);
  const demande = (await db.select().from(demandesDocuments).where(eq(demandesDocuments.id, id)).limit(1))[0];
  if (!demande || demande.compteNumero !== session.compteNumero || !demande.documentCheminR2) {
    return c.json({ erreur: "Document introuvable." }, 404);
  }

  const objet = await c.env.DOCUMENTS.get(demande.documentCheminR2);
  if (!objet) return c.json({ erreur: "Fichier introuvable dans le stockage." }, 404);

  const nomFichier = (demande.documentNomOriginal ?? "document").replace(/"/g, "");
  const typeMime = demande.documentTypeMime || objet.httpMetadata?.contentType || "application/octet-stream";
  const disposition = c.req.query("telecharger") ? "attachment" : "inline";

  return new Response(objet.body as unknown as BodyInit, {
    headers: { "Content-Type": typeMime, "Content-Disposition": `${disposition}; filename="${nomFichier}"` },
  });
});

/**
 * Demande de modification des coordonnées (section 5.6) : jamais une mise à
 * jour directe du compte — toujours soumise à validation du trésorier ou de
 * l'administrateur. Un refus n'empêche pas une nouvelle demande.
 */
membre.post("/coordonnees/demander", async (c) => {
  const session = c.get("membre");
  if (!session) return c.json({ erreur: "Connexion requise." }, 401);

  const body = await c.req
    .json<{ telephone?: string; telephone2?: string; telephone3?: string; telephone4?: string; email?: string }>()
    .catch(() => ({}) as Record<string, never>);
  const telephone = body.telephone?.trim() || null;
  const telephone2 = body.telephone2?.trim() || null;
  const telephone3 = body.telephone3?.trim() || null;
  const telephone4 = body.telephone4?.trim() || null;
  const email = body.email?.trim() || null;
  if (!telephone && !telephone2 && !telephone3 && !telephone4 && !email) {
    return c.json({ erreur: "Indiquez au moins un téléphone ou un e-mail." }, 400);
  }

  const db = createDb(c.env.DB);
  const maintenant = new Date().toISOString();
  await db.insert(demandesCoordonnees).values({
    compteNumero: session.compteNumero,
    telephone,
    telephone2,
    telephone3,
    telephone4,
    email,
    statut: "EnAttente",
    creeLe: maintenant,
  });

  await consignerAudit(c.env.DB, {
    utilisateurId: null,
    action: "membre.demande_coordonnees",
    cible: `compte:${session.compteNumero}`,
    details: { telephone, telephone2, telephone3, telephone4, email },
  });

  const numerosProposes = [telephone, telephone2, telephone3, telephone4].filter(Boolean);
  await notifierRole(db, c.env, "demande_coordonnees", {
    titre: "Nouvelle demande de modification de coordonnées",
    message: `Compte N° ${session.compteNumero} propose${numerosProposes.length ? ` ${numerosProposes.length} numéro(s) de téléphone` : ""}${numerosProposes.length && email ? " et" : ""}${email ? ` e-mail ${email}` : ""}.`,
    lien: `/comptes/${session.compteNumero}`,
  });

  return c.json({ ok: true }, 201);
});

membre.post("/deconnexion", async (c) => {
  const jeton = getCookie(c, SESSION_MEMBRE_COOKIE);
  if (jeton) {
    const db = createDb(c.env.DB);
    await db.delete(sessionsMembre).where(eq(sessionsMembre.id, jeton));
  }
  deleteCookie(c, SESSION_MEMBRE_COOKIE, { path: "/" });
  return c.json({ ok: true });
});

membre.get("/moi", (c) => {
  const session = c.get("membre");
  if (!session) return c.json({ connecte: false });
  return c.json({ connecte: true, compte: session });
});

membre.get("/tableau-de-bord", async (c) => {
  const session = c.get("membre");
  if (!session) return c.json({ erreur: "Connexion requise." }, 401);

  const db = createDb(c.env.DB);
  const ligneCompte = (await db.select().from(comptesTable).where(eq(comptesTable.numero, session.compteNumero)).limit(1))[0];
  if (!ligneCompte) return c.json({ erreur: "Compte introuvable." }, 404);

  const compte: Compte = {
    numero: ligneCompte.numero,
    formule: ligneCompte.formule,
    statut: ligneCompte.statut,
    debutCotisation: ligneCompte.debutCotisation,
    finCotisation: ligneCompte.finCotisation,
    fraisAdhesionDus: ligneCompte.fraisAdhesionDus,
  };

  const ligneParametres = (await db.select().from(parametresAssociation).where(eq(parametresAssociation.id, 1)).limit(1))[0];

  const lignesPaiements = await db
    .select()
    .from(paiementsTable)
    .where(eq(paiementsTable.compteNumero, session.compteNumero))
    .orderBy(desc(paiementsTable.creeLe));
  const paiements: Paiement[] = lignesPaiements.map((p) => ({
    compteNumero: p.compteNumero,
    type: p.type,
    moisConcerne: p.moisConcerne,
    montant: p.montant,
    statut: p.statut,
  }));

  const { params, jourLimite } = await chargerParametresTarifs(c.env.DB);
  const detail = calculerDetailCompte(compte, paiements, params, new Date(), jourLimite);

  const personnes = await db.select().from(personnesTable).where(eq(personnesTable.compteNumero, session.compteNumero));

  const recusDuCompte = await db
    .select({ id: recusTable.id, numero: recusTable.numero, paiementId: recusTable.paiementId, type: recusTable.type })
    .from(recusTable)
    .where(and(eq(recusTable.compteNumero, session.compteNumero), eq(recusTable.type, "Recu")));
  const recuParPaiement = new Map(recusDuCompte.map((r) => [r.paiementId, r]));

  const recusAnnuelsDuCompte = await db
    .select({ id: recusTable.id, numero: recusTable.numero, annee: recusTable.annee, montant: recusTable.montant, genereLe: recusTable.genereLe })
    .from(recusTable)
    .where(and(eq(recusTable.compteNumero, session.compteNumero), eq(recusTable.type, "RecuAnnuel")))
    .orderBy(desc(recusTable.annee));

  const demandesPersonnesDuCompte = await db
    .select({
      id: demandesPersonnes.id,
      nom: demandesPersonnes.nom,
      prenom: demandesPersonnes.prenom,
      statut: demandesPersonnes.statut,
      motifRefus: demandesPersonnes.motifRefus,
      creeLe: demandesPersonnes.creeLe,
    })
    .from(demandesPersonnes)
    .where(eq(demandesPersonnes.compteNumero, session.compteNumero))
    .orderBy(desc(demandesPersonnes.creeLe));

  const demandesDocumentsDuCompte = await db
    .select({
      id: demandesDocuments.id,
      libelle: demandesDocuments.libelle,
      note: demandesDocuments.note,
      statut: demandesDocuments.statut,
      documentNomOriginal: demandesDocuments.documentNomOriginal,
      motifRefus: demandesDocuments.motifRefus,
      demandeLe: demandesDocuments.demandeLe,
      recuLe: demandesDocuments.recuLe,
    })
    .from(demandesDocuments)
    .where(eq(demandesDocuments.compteNumero, session.compteNumero))
    .orderBy(desc(demandesDocuments.demandeLe));

  const demandesCoordonneesDuCompte = await db
    .select({
      id: demandesCoordonnees.id,
      telephone: demandesCoordonnees.telephone,
      telephone2: demandesCoordonnees.telephone2,
      telephone3: demandesCoordonnees.telephone3,
      telephone4: demandesCoordonnees.telephone4,
      email: demandesCoordonnees.email,
      statut: demandesCoordonnees.statut,
      motifRefus: demandesCoordonnees.motifRefus,
      creeLe: demandesCoordonnees.creeLe,
    })
    .from(demandesCoordonnees)
    .where(eq(demandesCoordonnees.compteNumero, session.compteNumero))
    .orderBy(desc(demandesCoordonnees.creeLe));

  // Information publique uniquement (titre/date/lieu) : jamais l'ordre du jour
  // détaillé ni les présences, réservés au personnel (domaine "assemblees").
  const maintenant = new Date().toISOString();
  const assembleesAVenir = await db
    .select({ id: assemblees.id, titre: assemblees.titre, date: assemblees.date, lieu: assemblees.lieu })
    .from(assemblees)
    .where(and(eq(assemblees.statut, "Planifiée"), gte(assemblees.date, maintenant)))
    .orderBy(asc(assemblees.date));

  return c.json({
    assembleesAVenir,
    demandesPersonnes: demandesPersonnesDuCompte,
    demandesCoordonnees: demandesCoordonneesDuCompte,
    compte: {
      numero: ligneCompte.numero,
      nomPayeur: ligneCompte.nomPayeur,
      prenomsPayeur: ligneCompte.prenomsPayeur,
      formule: ligneCompte.formule,
      statut: ligneCompte.statut,
      debutCotisation: ligneCompte.debutCotisation,
      finCotisation: ligneCompte.finCotisation,
      telephone: ligneCompte.telephone,
      telephone2: ligneCompte.telephone2,
      telephone3: ligneCompte.telephone3,
      telephone4: ligneCompte.telephone4,
      email: ligneCompte.email,
    },
    // Coordonnées de paiement de l'association (section 5.6) : jamais l'IBAN
    // complet caché, l'adhérent en a besoin pour payer — seul le personnel
    // sans accès aux contacts (section 5.10) a une restriction équivalente.
    coordonneesPaiement: {
      iban: ligneParametres?.iban ?? null,
      bic: ligneParametres?.bic ?? null,
      titulaireCompte: ligneParametres?.titulaireCompte ?? null,
      numeroWero: ligneParametres?.numeroWero ?? null,
    },
    detail,
    personnes: personnes.map((p) => ({ nom: p.nom, prenom: p.prenom, role: p.role })),
    // Liste complète (un compte compte au plus quelques centaines de lignes) :
    // nécessaire pour reconstruire la grille annuelle de n'importe quelle année,
    // pas seulement les tout derniers paiements. Inclut les déclarations en
    // attente/refusées (statut exposé) : le détail/solde ci-dessus ne compte,
    // lui, que les paiements validés (packages/core/cotisation.ts).
    paiements: lignesPaiements
      .filter((p) => p.statut !== "annule")
      .map((p) => ({
        id: p.id,
        type: p.type,
        moisConcerne: p.moisConcerne,
        montant: p.montant,
        statut: p.statut,
        mode: p.mode,
        recuId: recuParPaiement.get(p.id)?.id ?? null,
      })),
    recusAnnuels: recusAnnuelsDuCompte,
    demandesDocuments: demandesDocumentsDuCompte,
  });
});

// Déclaration de paiement par le membre (section 5.6 bis) : le prochain mois
// proposé par défaut, même logique que la saisie trésorier (prochain-mois du
// compte), jamais un paramètre libre — un adhérent ne peut interroger que son
// propre compte (session).
membre.get("/paiements/prochain-mois", async (c) => {
  const session = c.get("membre");
  if (!session) return c.json({ erreur: "Connexion requise." }, 401);

  const db = createDb(c.env.DB);
  const compte = (await db.select().from(comptesTable).where(eq(comptesTable.numero, session.compteNumero)).limit(1))[0];
  if (!compte) return c.json({ erreur: "Compte introuvable." }, 404);

  const dernier = (
    await db
      .select({ maxMois: max(paiementsTable.moisConcerne) })
      .from(paiementsTable)
      .where(and(eq(paiementsTable.compteNumero, session.compteNumero), eq(paiementsTable.type, "Cotisation"), eq(paiementsTable.statut, "valide")))
  )[0];

  const { params } = await chargerParametresTarifs(c.env.DB);
  const moisDepart = dernier?.maxMois ? moisAPayer(dernier.maxMois, 2)[1]! : compte.debutCotisation;
  const tarif = tarifDuCompte(
    { numero: compte.numero, formule: compte.formule, statut: compte.statut, debutCotisation: compte.debutCotisation, finCotisation: compte.finCotisation, fraisAdhesionDus: compte.fraisAdhesionDus },
    params
  );

  return c.json({ moisDepart, tarif });
});

const MODES_DECLARABLES = ["Virement", "Wero"] as const;

membre.post("/paiements/declarer", async (c) => {
  const session = c.get("membre");
  if (!session) return c.json({ erreur: "Connexion requise." }, 401);

  const body = await c.req
    .json<{ mois?: string[]; mode?: string; datePaiement?: string; telephone?: string; reference?: string }>()
    .catch(() => ({}) as Record<string, never>);

  const mois = Array.isArray(body.mois) ? [...new Set(body.mois)].filter((m) => /^\d{4}-\d{2}$/.test(m)) : [];
  if (mois.length === 0) return c.json({ erreur: "Sélectionnez au moins un mois." }, 400);
  // Jusqu'à 3 ans en une seule déclaration (payer toute une année, ou plusieurs
  // années d'un coup) : au-delà, montant/mois invraisemblable (garde-fou 5.6 bis).
  if (mois.length > 36) return c.json({ erreur: "36 mois au maximum (3 ans) par déclaration." }, 400);
  if (!body.mode || !MODES_DECLARABLES.includes(body.mode as (typeof MODES_DECLARABLES)[number])) {
    return c.json({ erreur: "Le moyen de paiement doit être virement ou Wero." }, 400);
  }
  const datePaiement = body.datePaiement && /^\d{4}-\d{2}-\d{2}$/.test(body.datePaiement) ? body.datePaiement : new Date().toISOString().slice(0, 10);

  const db = createDb(c.env.DB);
  const compte = (await db.select().from(comptesTable).where(eq(comptesTable.numero, session.compteNumero)).limit(1))[0];
  if (!compte) return c.json({ erreur: "Compte introuvable." }, 404);
  if (compte.statut !== "Actif") return c.json({ erreur: "Ce compte est clos : aucune déclaration possible." }, 409);

  const ligneParametres = (await db.select().from(parametresAssociation).where(eq(parametresAssociation.id, 1)).limit(1))[0];
  const plafond = ligneParametres?.plafondDeclarationsParJour ?? 36;

  const maintenant = new Date();
  const maintenantIso = maintenant.toISOString();
  const aujourdhui = maintenantIso.slice(0, 10);

  const paiementsExistants = await db.select().from(paiementsTable).where(eq(paiementsTable.compteNumero, session.compteNumero));

  // Garde-fou : plafond de mois déclarés par jour, tous comptes confondus pour
  // ce compte (section 5.6 bis) — une seule déclaration peut déjà couvrir
  // plusieurs années ; le plafond protège contre un abus répété dans la journée,
  // pas contre un paiement d'avance légitime sur plusieurs mois.
  const moisDeclaresAujourdhui = paiementsExistants.filter(
    (p) => p.origine === "declare_membre" && p.creeLe.slice(0, 10) === aujourdhui
  ).length;
  if (moisDeclaresAujourdhui + mois.length > plafond) {
    return c.json({ erreur: `Limite de ${plafond} mois déclarés par jour atteinte. Réessayez demain, ou contactez le trésorier.` }, 429);
  }

  // Garde-fou : anti-doublon (même compte, même mois déjà déclaré ou validé).
  const moisDejaCouverts = new Set(
    paiementsExistants
      .filter((p) => p.type === "Cotisation" && (p.statut === "valide" || p.statut === "en_attente_validation"))
      .map((p) => p.moisConcerne?.slice(0, 7))
  );
  const doublons = mois.filter((m) => moisDejaCouverts.has(m));
  if (doublons.length > 0) {
    return c.json({ erreur: `Déjà déclaré ou validé pour : ${doublons.join(", ")}.` }, 409);
  }

  const { params } = await chargerParametresTarifs(c.env.DB);
  const tarif = tarifDuCompte(
    { numero: compte.numero, formule: compte.formule, statut: compte.statut, debutCotisation: compte.debutCotisation, finCotisation: compte.finCotisation, fraisAdhesionDus: compte.fraisAdhesionDus },
    params
  );

  for (const m of mois) {
    await db.insert(paiementsTable).values({
      compteNumero: session.compteNumero,
      datePaiement,
      type: "Cotisation",
      moisConcerne: `${m}-01`,
      montant: tarif,
      mode: body.mode as (typeof MODES_DECLARABLES)[number],
      note: body.reference?.trim() || null,
      origine: "declare_membre",
      statut: "en_attente_validation",
      creeLe: maintenantIso,
    });
  }

  const telephone = body.telephone?.trim();
  if (telephone && telephone !== compte.telephone) {
    await db.update(comptesTable).set({ telephone }).where(eq(comptesTable.numero, session.compteNumero));
  }

  await consignerAudit(c.env.DB, {
    utilisateurId: null,
    action: "membre.declarer_paiement",
    cible: `compte:${session.compteNumero}`,
    details: { mois, mode: body.mode, montant: tarif * mois.length },
  });

  const moisLabel = mois.map((m) => m.split("-").reverse().join("/")).join(", ");
  await notifierRole(db, c.env, "declaration_paiement", {
    titre: "Nouvelle déclaration de paiement",
    message: `N° ${compte.numero} ${compte.nomPayeur} ${compte.prenomsPayeur} déclare ${euros(tarif * mois.length)} pour ${moisLabel} (${body.mode}).`,
    lien: "/paiements",
  });

  return c.json({ ok: true, montant: tarif * mois.length }, 201);
});

membre.get("/recus/:id/pdf", async (c) => {
  const session = c.get("membre");
  if (!session) return c.json({ erreur: "Connexion requise." }, 401);

  const id = Number(c.req.param("id"));
  const db = createDb(c.env.DB);
  const recu = (await db.select().from(recusTable).where(eq(recusTable.id, id)).limit(1))[0];
  // Un adhérent ne peut jamais récupérer le reçu d'un autre compte, même en devinant l'id.
  if (!recu || recu.compteNumero !== session.compteNumero) return c.json({ erreur: "Reçu introuvable." }, 404);

  const objet = await c.env.RECUS.get(recu.cheminR2);
  if (!objet) return c.json({ erreur: "Fichier PDF introuvable dans le stockage." }, 404);

  return new Response(objet.body as unknown as BodyInit, {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${recu.numero}.pdf"` },
  });
});

// Messages groupés (section 5.3) : boîte « dans l'app » de l'adhérent — entrées
// du canal DansApp qui lui sont adressées, les plus récentes d'abord.
membre.get("/annonces", async (c) => {
  const session = c.get("membre");
  if (!session) return c.json({ erreur: "Connexion requise." }, 401);

  const db = createDb(c.env.DB);
  const lignes = await db
    .select({
      id: annoncesDestinataires.id,
      titre: annoncesTable.titre,
      message: annoncesTable.message,
      pieceJointeNomFichier: annoncesTable.pieceJointeNomFichier,
      lu: annoncesDestinataires.lu,
      creeLe: annoncesDestinataires.creeLe,
    })
    .from(annoncesDestinataires)
    .innerJoin(annoncesTable, eq(annoncesDestinataires.annonceId, annoncesTable.id))
    .where(and(eq(annoncesDestinataires.compteNumero, session.compteNumero), eq(annoncesDestinataires.canal, "DansApp")))
    .orderBy(desc(annoncesDestinataires.creeLe));

  return c.json({ resultats: lignes, nonLues: lignes.filter((l) => !l.lu).length });
});

membre.post("/annonces/:id/lu", async (c) => {
  const session = c.get("membre");
  if (!session) return c.json({ erreur: "Connexion requise." }, 401);

  const id = Number(c.req.param("id"));
  const db = createDb(c.env.DB);
  const ligne = (await db.select().from(annoncesDestinataires).where(eq(annoncesDestinataires.id, id)).limit(1))[0];
  // Un adhérent ne peut jamais marquer comme lue l'annonce d'un autre compte, même en devinant l'id.
  if (!ligne || ligne.compteNumero !== session.compteNumero) return c.json({ erreur: "Introuvable." }, 404);

  await db.update(annoncesDestinataires).set({ lu: true }).where(eq(annoncesDestinataires.id, id));
  return c.json({ ok: true });
});

membre.post("/annonces/tout-lu", async (c) => {
  const session = c.get("membre");
  if (!session) return c.json({ erreur: "Connexion requise." }, 401);

  const db = createDb(c.env.DB);
  await db
    .update(annoncesDestinataires)
    .set({ lu: true })
    .where(and(eq(annoncesDestinataires.compteNumero, session.compteNumero), eq(annoncesDestinataires.canal, "DansApp")));

  return c.json({ ok: true });
});

// Téléchargement de la pièce jointe d'une annonce qui lui a été adressée.
// `:id` est l'id de la ligne `annoncesDestinataires` (même id que `/lu`
// ci-dessus) : un adhérent ne peut jamais récupérer la pièce jointe d'un
// envoi destiné à un autre compte, même en devinant l'id.
membre.get("/annonces/:id/piece-jointe", async (c) => {
  const session = c.get("membre");
  if (!session) return c.json({ erreur: "Connexion requise." }, 401);

  const id = Number(c.req.param("id"));
  const db = createDb(c.env.DB);
  const destinataire = (await db.select().from(annoncesDestinataires).where(eq(annoncesDestinataires.id, id)).limit(1))[0];
  if (!destinataire || destinataire.compteNumero !== session.compteNumero) return c.json({ erreur: "Introuvable." }, 404);

  const annonce = (await db.select().from(annoncesTable).where(eq(annoncesTable.id, destinataire.annonceId)).limit(1))[0];
  if (!annonce || !annonce.pieceJointeCheminR2) return c.json({ erreur: "Pièce jointe introuvable." }, 404);

  const objet = await c.env.DOCUMENTS.get(annonce.pieceJointeCheminR2);
  if (!objet) return c.json({ erreur: "Fichier introuvable dans le stockage." }, 404);

  const nomFichier = (annonce.pieceJointeNomFichier ?? "document").replace(/"/g, "");
  const typeMime = annonce.pieceJointeTypeMime || objet.httpMetadata?.contentType || "application/octet-stream";
  const disposition = c.req.query("telecharger") ? "attachment" : "inline";

  return new Response(objet.body as unknown as BodyInit, {
    headers: { "Content-Type": typeMime, "Content-Disposition": `${disposition}; filename="${nomFichier}"` },
  });
});

// Abonnement aux notifications push (navigateur/PWA) : un adhérent peut en
// avoir plusieurs (un par appareil installé) — voir lib/push.ts.
membre.post("/push-abonnement", async (c) => {
  const session = c.get("membre");
  if (!session) return c.json({ erreur: "Connexion requise." }, 401);

  const body = await c.req.json<Partial<AbonnementPush>>().catch(() => ({}) as Partial<AbonnementPush>);
  if (!body.endpoint || !body.keys?.p256dh || !body.keys?.auth) {
    return c.json({ erreur: "Abonnement incomplet." }, 400);
  }

  const db = createDb(c.env.DB);
  await enregistrerAbonnementPush(db, { compteNumero: session.compteNumero }, body as AbonnementPush);
  return c.json({ ok: true });
});

membre.delete("/push-abonnement", async (c) => {
  const session = c.get("membre");
  if (!session) return c.json({ erreur: "Connexion requise." }, 401);

  const body = await c.req.json<{ endpoint?: string }>().catch(() => ({}) as { endpoint?: string });
  if (!body.endpoint) return c.json({ erreur: "Endpoint manquant." }, 400);

  const db = createDb(c.env.DB);
  await supprimerAbonnementPush(db, { compteNumero: session.compteNumero }, body.endpoint);
  return c.json({ ok: true });
});

export default membre;
