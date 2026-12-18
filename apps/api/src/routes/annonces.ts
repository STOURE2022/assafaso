import { Hono } from "hono";
import {
  annonces as annoncesTable,
  annoncesDestinataires,
  comptes as comptesTable,
  createDb,
  paiements as paiementsTable,
  personnes as personnesTable,
  utilisateurs as utilisateursTable,
} from "@asofaso/db";
import { desc, eq } from "drizzle-orm";
import type { Compte, Paiement } from "@asofaso/core";
import { exigerRole } from "../middleware/roles";
import { chargerParametresTarifs } from "../lib/parametresTarifs";
import { calculerDetailCompte } from "../lib/detailCompte";
import { ConsoleEmailSender } from "../lib/email";
import { consignerAudit } from "../lib/audit";
import type { Env, Variables } from "../types";

const annoncesRouter = new Hono<{ Bindings: Env; Variables: Variables }>();
const emailSender = new ConsoleEmailSender();

// Matrice des droits (section 3) : Messages groupés = Administrateur et Secrétaire
// (E), Trésorier (L, consultation du journal seulement) — ni Comptable ni Lecture seule.
annoncesRouter.use("*", exigerRole("Administrateur", "Tresorier", "Secretaire"));
const exigerEcriture = exigerRole("Administrateur", "Secretaire");

function assainirNomFichier(nom: string): string {
  const base = nom.replace(/[^a-zA-Z0-9.-]/g, "_");
  return base.slice(-100) || "document";
}

const TYPES_MIME_PAR_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

function devinerTypeMime(nomFichier: string): string {
  const extension = nomFichier.split(".").pop()?.toLowerCase() ?? "";
  return TYPES_MIME_PAR_EXTENSION[extension] ?? "application/octet-stream";
}

const TAILLE_MAX_PIECE_JOINTE_OCTETS = 15 * 1024 * 1024; // 15 Mo : large pour un PDF/courrier, reste raisonnable.

// Upload de la pièce jointe d'une annonce (facultative) : renvoie les
// métadonnées à transmettre telles quelles au POST "/" qui crée l'annonce.
annoncesRouter.post("/piece-jointe", exigerEcriture, async (c) => {
  const body = await c.req.parseBody();
  const fichier = body.fichier;
  if (!(fichier instanceof File) || fichier.size === 0) return c.json({ erreur: "Fichier requis." }, 400);
  if (fichier.size > TAILLE_MAX_PIECE_JOINTE_OCTETS) {
    return c.json({ erreur: `Fichier trop lourd (max ${TAILLE_MAX_PIECE_JOINTE_OCTETS / (1024 * 1024)} Mo).` }, 400);
  }

  const chemin = `annonces/${Date.now()}-${assainirNomFichier(fichier.name)}`;
  const typeMime = fichier.type || devinerTypeMime(fichier.name);
  await c.env.DOCUMENTS.put(chemin, await fichier.arrayBuffer(), { httpMetadata: { contentType: typeMime } });

  return c.json({ chemin, nomFichier: fichier.name, typeMime, tailleOctets: fichier.size }, 201);
});

type Filtre = { type: "Tous" | "Formule" | "Pays" | "NiveauPaiement" | "Manuel"; valeur?: string; numeros?: number[] };

interface Candidat {
  numero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  email: string | null;
  consentementAnnonces: boolean;
}

function versCompte(c: typeof comptesTable.$inferSelect): Compte {
  return {
    numero: c.numero,
    formule: c.formule,
    statut: c.statut,
    debutCotisation: c.debutCotisation,
    finCotisation: c.finCotisation,
    fraisAdhesionDus: c.fraisAdhesionDus,
  };
}

async function resoudreAudience(c: { env: Env }, filtre: Filtre): Promise<{ candidats: Candidat[]; resume: string }> {
  const db = createDb(c.env.DB);
  const lignesComptes = await db.select().from(comptesTable);
  const actifs = lignesComptes.filter((ligne) => ligne.statut === "Actif");

  let selection = actifs;
  let resume = "Tous les comptes actifs";

  if (filtre.type === "Formule" && filtre.valeur) {
    selection = actifs.filter((ligne) => ligne.formule === filtre.valeur);
    resume = `Formule ${filtre.valeur}`;
  } else if (filtre.type === "Pays" && filtre.valeur) {
    const titulaires = await db.select().from(personnesTable).where(eq(personnesTable.role, "Titulaire"));
    const paysParCompte = new Map(titulaires.map((p) => [p.compteNumero, p.pays]));
    selection = actifs.filter((ligne) => paysParCompte.get(ligne.numero) === filtre.valeur);
    resume = `Pays du titulaire : ${filtre.valeur}`;
  } else if (filtre.type === "NiveauPaiement" && filtre.valeur) {
    const lignesPaiements = await db.select().from(paiementsTable);
    const { params, jourLimite } = await chargerParametresTarifs(c.env.DB);
    const paiementsParCompte = new Map<number, Paiement[]>();
    for (const p of lignesPaiements) {
      const liste = paiementsParCompte.get(p.compteNumero) ?? [];
      liste.push({ compteNumero: p.compteNumero, type: p.type as Paiement["type"], moisConcerne: p.moisConcerne, montant: p.montant, statut: p.statut });
      paiementsParCompte.set(p.compteNumero, liste);
    }
    const maintenant = new Date();
    selection = actifs.filter((ligne) => {
      const detail = calculerDetailCompte(versCompte(ligne), paiementsParCompte.get(ligne.numero) ?? [], params, maintenant, jourLimite);
      return filtre.valeur === "retard" ? detail.statut === "retard" : detail.statut === "a_jour" || detail.statut === "a_jour_avance";
    });
    resume = filtre.valeur === "retard" ? "Comptes en retard" : "Comptes à jour";
  } else if (filtre.type === "Manuel") {
    const numeros = new Set(filtre.numeros ?? []);
    selection = actifs.filter((ligne) => numeros.has(ligne.numero));
    resume = `Sélection manuelle (${selection.length} compte(s))`;
  }

  return {
    candidats: selection.map((ligne) => ({
      numero: ligne.numero,
      nomPayeur: ligne.nomPayeur,
      prenomsPayeur: ligne.prenomsPayeur,
      email: ligne.email,
      consentementAnnonces: ligne.consentementAnnonces,
    })),
    resume,
  };
}

annoncesRouter.post("/previsualiser", exigerEcriture, async (c) => {
  const body = await c.req.json<{ filtre?: Filtre; canalEmail?: boolean }>().catch(() => ({}) as { filtre?: Filtre; canalEmail?: boolean });
  if (!body.filtre?.type) return c.json({ erreur: "Filtre d'audience requis." }, 400);

  const { candidats, resume } = await resoudreAudience(c, body.filtre);
  const nbExclusEmail = body.canalEmail ? candidats.filter((ca) => !ca.email || !ca.consentementAnnonces).length : 0;

  return c.json({
    nbDestinataires: candidats.length,
    nbExclusEmail,
    resume,
    exemples: candidats.slice(0, 5).map((ca) => `${ca.nomPayeur} ${ca.prenomsPayeur}`),
  });
});

annoncesRouter.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const lignes = await db
    .select({
      id: annoncesTable.id,
      titre: annoncesTable.titre,
      canalEmail: annoncesTable.canalEmail,
      canalApp: annoncesTable.canalApp,
      filtreResume: annoncesTable.filtreResume,
      nbDestinataires: annoncesTable.nbDestinataires,
      nbExclus: annoncesTable.nbExclus,
      pieceJointeNomFichier: annoncesTable.pieceJointeNomFichier,
      creeLe: annoncesTable.creeLe,
      creeParNom: utilisateursTable.nom,
    })
    .from(annoncesTable)
    .leftJoin(utilisateursTable, eq(annoncesTable.creePar, utilisateursTable.id))
    .orderBy(desc(annoncesTable.creeLe));

  return c.json({ resultats: lignes });
});

annoncesRouter.get("/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const db = createDb(c.env.DB);

  const annonce = (
    await db
      .select({
        id: annoncesTable.id,
        titre: annoncesTable.titre,
        message: annoncesTable.message,
        canalEmail: annoncesTable.canalEmail,
        canalApp: annoncesTable.canalApp,
        filtreResume: annoncesTable.filtreResume,
        nbDestinataires: annoncesTable.nbDestinataires,
        nbExclus: annoncesTable.nbExclus,
        pieceJointeNomFichier: annoncesTable.pieceJointeNomFichier,
        pieceJointeTailleOctets: annoncesTable.pieceJointeTailleOctets,
        creeLe: annoncesTable.creeLe,
        creeParNom: utilisateursTable.nom,
      })
      .from(annoncesTable)
      .leftJoin(utilisateursTable, eq(annoncesTable.creePar, utilisateursTable.id))
      .where(eq(annoncesTable.id, id))
      .limit(1)
  )[0];
  if (!annonce) return c.json({ erreur: "Message introuvable." }, 404);

  const destinataires = await db
    .select({
      id: annoncesDestinataires.id,
      compteNumero: annoncesDestinataires.compteNumero,
      nomPayeur: comptesTable.nomPayeur,
      prenomsPayeur: comptesTable.prenomsPayeur,
      canal: annoncesDestinataires.canal,
      statut: annoncesDestinataires.statut,
      lu: annoncesDestinataires.lu,
    })
    .from(annoncesDestinataires)
    .innerJoin(comptesTable, eq(annoncesDestinataires.compteNumero, comptesTable.numero))
    .where(eq(annoncesDestinataires.annonceId, id))
    .orderBy(comptesTable.nomPayeur);

  return c.json({ annonce, destinataires });
});

annoncesRouter.post("/", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req
    .json<{
      titre?: string;
      message?: string;
      canalEmail?: boolean;
      canalApp?: boolean;
      filtre?: Filtre;
      pieceJointeCheminR2?: string;
      pieceJointeNomFichier?: string;
      pieceJointeTypeMime?: string;
      pieceJointeTailleOctets?: number;
    }>()
    .catch(() => ({}) as Record<string, never>);

  const titre = (body.titre ?? "").trim();
  const message = (body.message ?? "").trim();
  if (!titre || !message) return c.json({ erreur: "Titre et message sont requis." }, 400);
  if (!body.canalEmail && !body.canalApp) return c.json({ erreur: "Choisissez au moins un canal d'envoi." }, 400);
  if (!body.filtre?.type) return c.json({ erreur: "Filtre d'audience requis." }, 400);

  const { candidats, resume } = await resoudreAudience(c, body.filtre);
  if (candidats.length === 0) return c.json({ erreur: "Aucun destinataire ne correspond à ce filtre." }, 400);

  const db = createDb(c.env.DB);
  const maintenant = new Date().toISOString();

  const insertionAnnonce = await db
    .insert(annoncesTable)
    .values({
      titre,
      message,
      canalEmail: !!body.canalEmail,
      canalApp: !!body.canalApp,
      filtreType: body.filtre.type,
      filtreResume: resume,
      nbDestinataires: candidats.length,
      nbExclus: 0,
      pieceJointeCheminR2: body.pieceJointeCheminR2 ?? null,
      pieceJointeNomFichier: body.pieceJointeNomFichier ?? null,
      pieceJointeTypeMime: body.pieceJointeTypeMime ?? null,
      pieceJointeTailleOctets: body.pieceJointeTailleOctets ?? null,
      creePar: utilisateur.id,
      creeLe: maintenant,
    })
    .returning({ id: annoncesTable.id });
  const annonceId = insertionAnnonce[0]!.id;

  let nbEnvoyesEmail = 0;
  let nbExclus = 0;
  let nbEnvoyesApp = 0;

  for (const candidat of candidats) {
    if (body.canalEmail) {
      if (candidat.email && candidat.consentementAnnonces) {
        await emailSender.envoyerAnnonce(candidat.email, titre, message);
        await db.insert(annoncesDestinataires).values({ annonceId, compteNumero: candidat.numero, canal: "Email", statut: "Envoye", creeLe: maintenant });
        nbEnvoyesEmail++;
      } else {
        nbExclus++;
      }
    }
    if (body.canalApp) {
      await db.insert(annoncesDestinataires).values({ annonceId, compteNumero: candidat.numero, canal: "DansApp", statut: "Envoye", creeLe: maintenant });
      nbEnvoyesApp++;
    }
  }

  if (nbExclus > 0) {
    await db.update(annoncesTable).set({ nbExclus }).where(eq(annoncesTable.id, annonceId));
  }

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "annonce.envoyer",
    cible: `annonce:${annonceId}`,
    details: { titre, canalEmail: !!body.canalEmail, canalApp: !!body.canalApp, nbDestinataires: candidats.length, nbExclus },
  });

  return c.json({ ok: true, id: annonceId, nbDestinataires: candidats.length, nbExclus, nbEnvoyesEmail, nbEnvoyesApp }, 201);
});

// Aperçu/téléchargement par le personnel de la pièce jointe déjà envoyée (pour
// vérifier ce qui a été transmis) ; le téléchargement par l'adhérent passe par
// sa propre route, `membre.get("/annonces/:id/piece-jointe")`.
annoncesRouter.get("/:id/piece-jointe", async (c) => {
  const id = Number(c.req.param("id"));
  const db = createDb(c.env.DB);
  const annonce = (await db.select().from(annoncesTable).where(eq(annoncesTable.id, id)).limit(1))[0];
  if (!annonce || !annonce.pieceJointeCheminR2) return c.json({ erreur: "Pièce jointe introuvable." }, 404);

  const objet = await c.env.DOCUMENTS.get(annonce.pieceJointeCheminR2);
  if (!objet) return c.json({ erreur: "Fichier introuvable dans le stockage." }, 404);

  const nomFichier = annonce.pieceJointeNomFichier ?? "document";
  const typeMime = annonce.pieceJointeTypeMime || objet.httpMetadata?.contentType || devinerTypeMime(nomFichier);
  const disposition = c.req.query("telecharger") ? "attachment" : "inline";

  return new Response(objet.body as unknown as BodyInit, {
    headers: {
      "Content-Type": typeMime,
      "Content-Disposition": `${disposition}; filename="${nomFichier.replace(/"/g, "")}"`,
    },
  });
});

export default annoncesRouter;
