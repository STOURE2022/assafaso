import { Hono } from "hono";
import { comptes as comptesTable, createDb, demandesDocuments, utilisateurs as utilisateursTable } from "@asofaso/db";
import { desc, eq } from "drizzle-orm";
import { exigerRole } from "../middleware/roles";
import { consignerAudit } from "../lib/audit";
import { notifierMembre } from "../lib/notifications";
import type { Env, Variables } from "../types";

const demandesDocumentsRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// Matrice des droits (section 3) : mêmes rôles que "Demandes de personnes" —
// Administrateur, Trésorier et Secrétaire uniquement.
demandesDocumentsRouter.use("*", exigerRole("Administrateur", "Tresorier", "Secretaire"));

demandesDocumentsRouter.get("/", async (c) => {
  const compteNumero = c.req.query("compte");
  const db = createDb(c.env.DB);

  let lignes = await db
    .select({
      id: demandesDocuments.id,
      compteNumero: demandesDocuments.compteNumero,
      libelle: demandesDocuments.libelle,
      note: demandesDocuments.note,
      statut: demandesDocuments.statut,
      documentNomOriginal: demandesDocuments.documentNomOriginal,
      documentTailleOctets: demandesDocuments.documentTailleOctets,
      motifRefus: demandesDocuments.motifRefus,
      demandeLe: demandesDocuments.demandeLe,
      recuLe: demandesDocuments.recuLe,
      demandeParNom: utilisateursTable.nom,
    })
    .from(demandesDocuments)
    .leftJoin(utilisateursTable, eq(demandesDocuments.demandeParUtilisateurId, utilisateursTable.id))
    .orderBy(desc(demandesDocuments.demandeLe));

  if (compteNumero) lignes = lignes.filter((l) => String(l.compteNumero) === compteNumero);

  return c.json({ resultats: lignes });
});

demandesDocumentsRouter.post("/", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req
    .json<{ compteNumero?: number; libelle?: string; note?: string }>()
    .catch(() => ({}) as Record<string, never>);

  const libelle = (body.libelle ?? "").trim();
  if (!body.compteNumero || !libelle) return c.json({ erreur: "Compte et libellé du document sont requis." }, 400);

  const db = createDb(c.env.DB);
  const compte = (await db.select().from(comptesTable).where(eq(comptesTable.numero, body.compteNumero)).limit(1))[0];
  if (!compte) return c.json({ erreur: "Compte introuvable." }, 404);

  const maintenant = new Date().toISOString();
  const insertion = await db
    .insert(demandesDocuments)
    .values({
      compteNumero: body.compteNumero,
      libelle,
      note: body.note?.trim() || null,
      statut: "EnAttente",
      demandeParUtilisateurId: utilisateur.id,
      demandeLe: maintenant,
    })
    .returning();

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "demande_document.creer",
    cible: `compte:${body.compteNumero}`,
    details: { libelle },
  });

  await notifierMembre(
    db,
    c.env,
    body.compteNumero,
    "Document demandé",
    `Le secrétariat vous demande : ${libelle}. Rendez-vous dans votre tableau de bord pour l'envoyer.`
  );

  return c.json(insertion[0], 201);
});

// Validation/refus du document envoyé par l'adhérent (section 5.3 bis) :
// seul un document "Recu" (envoyé, pas encore traité) peut être tranché —
// jamais une demande encore "EnAttente" (rien envoyé) ni déjà traitée.
demandesDocumentsRouter.post("/:id/valider", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));

  const db = createDb(c.env.DB);
  const demande = (await db.select().from(demandesDocuments).where(eq(demandesDocuments.id, id)).limit(1))[0];
  if (!demande) return c.json({ erreur: "Demande introuvable." }, 404);
  if (demande.statut !== "Recu") return c.json({ erreur: "Cette demande n'a pas (ou plus) de document à valider." }, 409);

  const maintenant = new Date().toISOString();
  await db
    .update(demandesDocuments)
    .set({ statut: "Validee", traiteLe: maintenant, traiteParUtilisateurId: utilisateur.id })
    .where(eq(demandesDocuments.id, id));

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "demande_document.valider",
    cible: `compte:${demande.compteNumero}`,
    details: { demandeId: id, libelle: demande.libelle },
  });

  await notifierMembre(db, c.env, demande.compteNumero, "Document validé", `Votre document « ${demande.libelle} » a été validé. Merci.`);

  return c.json({ ok: true });
});

demandesDocumentsRouter.post("/:id/refuser", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req.json<{ motif?: string }>().catch(() => ({}) as { motif?: string });
  const motif = (body.motif ?? "").trim();
  if (!motif) return c.json({ erreur: "Le motif du refus est obligatoire." }, 400);

  const db = createDb(c.env.DB);
  const demande = (await db.select().from(demandesDocuments).where(eq(demandesDocuments.id, id)).limit(1))[0];
  if (!demande) return c.json({ erreur: "Demande introuvable." }, 404);
  if (demande.statut !== "Recu") return c.json({ erreur: "Cette demande n'a pas (ou plus) de document à refuser." }, 409);

  const maintenant = new Date().toISOString();
  await db
    .update(demandesDocuments)
    .set({ statut: "Refusee", motifRefus: motif, traiteLe: maintenant, traiteParUtilisateurId: utilisateur.id })
    .where(eq(demandesDocuments.id, id));

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "demande_document.refuser",
    cible: `compte:${demande.compteNumero}`,
    details: { demandeId: id, motif },
  });

  await notifierMembre(
    db,
    c.env,
    demande.compteNumero,
    "Document refusé",
    `Votre document « ${demande.libelle} » a été refusé : ${motif}. Merci de le renvoyer depuis votre tableau de bord.`
  );

  return c.json({ ok: true });
});

const TYPES_MIME_PAR_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
};

function devinerTypeMime(nomFichier: string): string {
  const extension = nomFichier.split(".").pop()?.toLowerCase() ?? "";
  return TYPES_MIME_PAR_EXTENSION[extension] ?? "application/octet-stream";
}

// Aperçu/téléchargement par le personnel du document envoyé par l'adhérent.
demandesDocumentsRouter.get("/:id/document", async (c) => {
  const id = Number(c.req.param("id"));
  const db = createDb(c.env.DB);
  const demande = (await db.select().from(demandesDocuments).where(eq(demandesDocuments.id, id)).limit(1))[0];
  if (!demande || !demande.documentCheminR2) return c.json({ erreur: "Document introuvable." }, 404);

  const objet = await c.env.DOCUMENTS.get(demande.documentCheminR2);
  if (!objet) return c.json({ erreur: "Fichier introuvable dans le stockage." }, 404);

  const nomFichier = demande.documentNomOriginal ?? "document";
  const typeMime = demande.documentTypeMime || objet.httpMetadata?.contentType || devinerTypeMime(nomFichier);
  const disposition = c.req.query("telecharger") ? "attachment" : "inline";

  return new Response(objet.body as unknown as BodyInit, {
    headers: {
      "Content-Type": typeMime,
      "Content-Disposition": `${disposition}; filename="${nomFichier.replace(/"/g, "")}"`,
    },
  });
});

export default demandesDocumentsRouter;
