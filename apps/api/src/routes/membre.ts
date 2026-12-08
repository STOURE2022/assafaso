import type { Context } from "hono";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import {
  annoncesDestinataires,
  annonces as annoncesTable,
  assemblees,
  comptes as comptesTable,
  createDb,
  demandesPersonnes,
  paiements as paiementsTable,
  personnes as personnesTable,
  recus as recusTable,
  sessionsMembre,
} from "@asofaso/db";
import { and, asc, desc, eq, gte } from "drizzle-orm";
import { genererJeton, hacherMotDePasse, verifierMotDePasse } from "../lib/crypto";
import { consignerAudit } from "../lib/audit";
import { chargerParametresTarifs } from "../lib/parametresTarifs";
import { calculerDetailCompte } from "../lib/detailCompte";
import { SESSION_MEMBRE_COOKIE } from "../middleware/sessionMembre";
import type { Compte, Paiement } from "@asofaso/core";
import type { Env, Variables } from "../types";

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

  const db = createDb(c.env.DB);
  let documentCheminR2: string | null = null;
  let documentNomOriginal: string | null = null;

  const fichier = body.document;
  if (fichier instanceof File && fichier.size > 0) {
    documentNomOriginal = fichier.name;
    documentCheminR2 = `demandes-personnes/${session.compteNumero}/${Date.now()}-${assainirNomFichier(fichier.name)}`;
    await c.env.DOCUMENTS.put(documentCheminR2, await fichier.arrayBuffer());
  }

  const maintenant = new Date().toISOString();
  await db.insert(demandesPersonnes).values({
    compteNumero: session.compteNumero,
    nom,
    prenom,
    sexe,
    dateNaissance,
    pays,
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
    compte: {
      numero: ligneCompte.numero,
      nomPayeur: ligneCompte.nomPayeur,
      prenomsPayeur: ligneCompte.prenomsPayeur,
      formule: ligneCompte.formule,
      statut: ligneCompte.statut,
      debutCotisation: ligneCompte.debutCotisation,
      finCotisation: ligneCompte.finCotisation,
      telephone: ligneCompte.telephone,
      email: ligneCompte.email,
    },
    detail,
    personnes: personnes.map((p) => ({ nom: p.nom, prenom: p.prenom, role: p.role })),
    // Liste complète (un compte compte au plus quelques centaines de lignes) :
    // nécessaire pour reconstruire la grille annuelle de n'importe quelle année,
    // pas seulement les tout derniers paiements.
    paiements: lignesPaiements
      .filter((p) => p.statut === "valide")
      .map((p) => ({
        id: p.id,
        type: p.type,
        moisConcerne: p.moisConcerne,
        montant: p.montant,
        mode: p.mode,
        recuId: recuParPaiement.get(p.id)?.id ?? null,
      })),
  });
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

export default membre;
