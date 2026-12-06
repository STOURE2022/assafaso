import type { Context } from "hono";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import {
  assemblees,
  codesConnexionMembre,
  comptes as comptesTable,
  createDb,
  demandesPersonnes,
  paiements as paiementsTable,
  personnes as personnesTable,
  recus as recusTable,
  sessionsMembre,
} from "@asofaso/db";
import { and, asc, desc, eq, gte } from "drizzle-orm";
import { genererJeton, sha256Hex } from "../lib/crypto";
import { ConsoleEmailSender } from "../lib/email";
import { consignerAudit } from "../lib/audit";
import { chargerParametresTarifs } from "../lib/parametresTarifs";
import { calculerDetailCompte } from "../lib/detailCompte";
import { SESSION_MEMBRE_COOKIE } from "../middleware/sessionMembre";
import type { Compte, Paiement } from "@asofaso/core";
import type { Env, Variables } from "../types";

const emailSender = new ConsoleEmailSender();
const membre = new Hono<{ Bindings: Env; Variables: Variables }>();

const DUREE_SESSION_MS = 12 * 60 * 60 * 1000;
const DUREE_LIEN_MS = 15 * 60 * 1000;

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
 * Identifiant = N° de compte (numérique) ou e-mail. Plusieurs comptes peuvent
 * partager le même e-mail (foyer) — simplification pour cette première brique
 * (M11) : on retient le plus petit numéro de compte, pas de sélection multiple.
 */
async function trouverCompteParIdentifiant(db: ReturnType<typeof createDb>, identifiant: string) {
  const valeur = identifiant.trim();
  if (!valeur) return null;

  if (/^\d+$/.test(valeur)) {
    const ligne = (await db.select().from(comptesTable).where(eq(comptesTable.numero, Number(valeur))).limit(1))[0];
    return ligne && ligne.email ? ligne : null;
  }

  const emailBas = valeur.toLowerCase();
  const tousLesComptes = await db.select().from(comptesTable);
  const correspondance = tousLesComptes
    .filter((c) => c.email && c.email.trim().toLowerCase() === emailBas)
    .sort((a, b) => a.numero - b.numero)[0];
  return correspondance ?? null;
}

async function envoyerLienOuConnecterDirectement(
  c: Context<{ Bindings: Env; Variables: Variables }>,
  db: ReturnType<typeof createDb>,
  compteNumero: number,
  email: string
) {
  // Mode développement (comme pour le personnel) : connexion directe, à
  // remettre à "false" avant tout accès réel.
  if (c.env.AUTH_CODE_DESACTIVE === "true") {
    await ouvrirSessionMembre(c, compteNumero);
    return { connecteDirectement: true };
  }

  const jeton = genererJeton();
  const jetonHache = await sha256Hex(jeton);
  const maintenant = new Date();
  await db.insert(codesConnexionMembre).values({
    compteNumero,
    jetonHache,
    expireLe: new Date(maintenant.getTime() + DUREE_LIEN_MS).toISOString(),
    creeLe: maintenant.toISOString(),
  });

  const lien = `/espace-adherent/connexion/${jeton}`;
  await emailSender.envoyerLienConnexionMembre(email, lien);
  return { connecteDirectement: false };
}

// Anti-énumération : chaque appel répond { ok: true }, que l'identifiant
// corresponde ou non à un compte connu.
membre.post("/demander-lien", async (c) => {
  const body = await c.req.json<{ identifiant?: string }>().catch(() => ({}) as { identifiant?: string });
  const db = createDb(c.env.DB);
  const compte = await trouverCompteParIdentifiant(db, body.identifiant ?? "");

  if (!compte) return c.json({ ok: true });

  const resultat = await envoyerLienOuConnecterDirectement(c, db, compte.numero, compte.email!);
  return c.json({ ok: true, ...resultat });
});

/**
 * Création d'accès en libre-service (M15) : l'adhérent prouve qu'il connaît
 * le N° de compte ET le nom de famille du titulaire, puis choisit l'e-mail à
 * utiliser pour se connecter. Contrairement à /demander-lien, cette route
 * n'a pas vocation anti-énumération : il faut indiquer explicitement si le
 * compte est introuvable ou si un accès existe déjà (le mot de passe/lien
 * n'est jamais révélé, seul l'état est communiqué).
 */
membre.post("/creer-acces", async (c) => {
  const body = await c.req
    .json<{ numero?: string; nom?: string; email?: string }>()
    .catch(() => ({}) as { numero?: string; nom?: string; email?: string });

  const numero = Number((body.numero ?? "").toString().trim());
  const nom = (body.nom ?? "").trim();
  const email = (body.email ?? "").trim();

  if (!Number.isInteger(numero) || !nom || !email) {
    return c.json({ erreur: "Merci de renseigner le N° de compte, le nom et l'e-mail." }, 400);
  }

  const db = createDb(c.env.DB);
  const ligne = (await db.select().from(comptesTable).where(eq(comptesTable.numero, numero)).limit(1))[0];
  if (!ligne || ligne.nomPayeur.trim().toLowerCase() !== nom.toLowerCase()) {
    return c.json({ erreur: "Numéro de compte ou nom introuvable. Vérifiez vos informations ou contactez le secrétariat." }, 404);
  }

  if (ligne.email) {
    return c.json({ erreur: "Un accès est déjà activé pour ce compte.", dejaActif: true }, 409);
  }

  await db.update(comptesTable).set({ email }).where(eq(comptesTable.numero, numero));
  await consignerAudit(c.env.DB, { utilisateurId: null, action: "membre.creer_acces", cible: `compte:${numero}`, details: { email } });

  const resultat = await envoyerLienOuConnecterDirectement(c, db, numero, email);
  return c.json({ ok: true, ...resultat });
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

membre.post("/verifier-lien", async (c) => {
  const body = await c.req.json<{ jeton?: string }>().catch(() => ({}) as { jeton?: string });
  const jeton = (body.jeton ?? "").trim();
  if (!jeton) return c.json({ erreur: "Lien invalide ou expiré." }, 401);

  const db = createDb(c.env.DB);
  const jetonHache = await sha256Hex(jeton);
  const demande = (
    await db.select().from(codesConnexionMembre).where(eq(codesConnexionMembre.jetonHache, jetonHache)).limit(1)
  )[0];

  const maintenant = new Date().toISOString();
  if (!demande || demande.utilise || demande.expireLe < maintenant) {
    return c.json({ erreur: "Lien invalide ou expiré." }, 401);
  }

  await db.update(codesConnexionMembre).set({ utilise: true }).where(eq(codesConnexionMembre.id, demande.id));
  await ouvrirSessionMembre(c, demande.compteNumero);

  return c.json({ ok: true });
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

export default membre;
