import { Hono } from "hono";
import { comptes as comptesTable, createDb, demandesPersonnes, personnes as personnesTable } from "@asofaso/db";
import { desc, eq } from "drizzle-orm";
import { exigerRole } from "../middleware/roles";
import { consignerAudit } from "../lib/audit";
import type { Env, Variables } from "../types";

const demandesRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// Matrice des droits (section 3) : Demandes de personnes = Administrateur,
// Trésorier et Secrétaire uniquement — ni le Comptable, ni la Lecture seule.
demandesRouter.use("*", exigerRole("Administrateur", "Tresorier", "Secretaire"));

demandesRouter.get("/", async (c) => {
  const statutFiltre = c.req.query("statut");
  const db = createDb(c.env.DB);

  const lignes = await db
    .select({
      id: demandesPersonnes.id,
      compteNumero: demandesPersonnes.compteNumero,
      nom: demandesPersonnes.nom,
      prenom: demandesPersonnes.prenom,
      sexe: demandesPersonnes.sexe,
      dateNaissance: demandesPersonnes.dateNaissance,
      pays: demandesPersonnes.pays,
      lienParente: demandesPersonnes.lienParente,
      documentNomOriginal: demandesPersonnes.documentNomOriginal,
      statut: demandesPersonnes.statut,
      motifRefus: demandesPersonnes.motifRefus,
      dateEntreeValidee: demandesPersonnes.dateEntreeValidee,
      creeLe: demandesPersonnes.creeLe,
      traiteLe: demandesPersonnes.traiteLe,
      compteNomPayeur: comptesTable.nomPayeur,
      comptePrenomsPayeur: comptesTable.prenomsPayeur,
    })
    .from(demandesPersonnes)
    .innerJoin(comptesTable, eq(demandesPersonnes.compteNumero, comptesTable.numero))
    .orderBy(desc(demandesPersonnes.creeLe));

  const resultats = statutFiltre ? lignes.filter((l) => l.statut === statutFiltre) : lignes;
  return c.json({ resultats });
});

const LIENS_PARENTE = ["Enfant", "Conjoint", "Parent", "Autre"] as const;

demandesRouter.post("/:id/valider", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req.json<{ dateEntree?: string; lienParente?: string }>().catch(() => ({}) as { dateEntree?: string; lienParente?: string });
  const dateEntree = (body.dateEntree ?? "").trim();
  if (!dateEntree) return c.json({ erreur: "La date d'entrée est requise." }, 400);
  if (!body.lienParente || !LIENS_PARENTE.includes(body.lienParente as (typeof LIENS_PARENTE)[number])) {
    return c.json({ erreur: "Le lien de parenté (enfant, conjoint, parent, autre) est requis." }, 400);
  }

  const db = createDb(c.env.DB);
  const demande = (await db.select().from(demandesPersonnes).where(eq(demandesPersonnes.id, id)).limit(1))[0];
  if (!demande) return c.json({ erreur: "Demande introuvable." }, 404);
  if (demande.statut !== "EnAttente") return c.json({ erreur: "Cette demande a déjà été traitée." }, 409);

  await db.insert(personnesTable).values({
    compteNumero: demande.compteNumero,
    role: "Personne à charge",
    sexe: demande.sexe,
    nom: demande.nom,
    prenom: demande.prenom,
    dateEntree,
    dateNaissance: demande.dateNaissance,
    pays: demande.pays,
    lienParente: body.lienParente as (typeof LIENS_PARENTE)[number],
  });

  const maintenant = new Date().toISOString();
  await db
    .update(demandesPersonnes)
    .set({ statut: "Validee", dateEntreeValidee: dateEntree, traiteLe: maintenant, traiteParUtilisateurId: utilisateur.id })
    .where(eq(demandesPersonnes.id, id));

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "demandes_personnes.valider",
    cible: `compte:${demande.compteNumero}`,
    details: { demandeId: id, nom: demande.nom, prenom: demande.prenom, dateEntree, lienParente: body.lienParente },
  });

  return c.json({ ok: true });
});

demandesRouter.post("/:id/refuser", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req.json<{ motif?: string }>().catch(() => ({}) as { motif?: string });
  const motif = (body.motif ?? "").trim();
  if (!motif) return c.json({ erreur: "Le motif du refus est requis." }, 400);

  const db = createDb(c.env.DB);
  const demande = (await db.select().from(demandesPersonnes).where(eq(demandesPersonnes.id, id)).limit(1))[0];
  if (!demande) return c.json({ erreur: "Demande introuvable." }, 404);
  if (demande.statut !== "EnAttente") return c.json({ erreur: "Cette demande a déjà été traitée." }, 409);

  const maintenant = new Date().toISOString();
  await db
    .update(demandesPersonnes)
    .set({ statut: "Refusee", motifRefus: motif, traiteLe: maintenant, traiteParUtilisateurId: utilisateur.id })
    .where(eq(demandesPersonnes.id, id));

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "demandes_personnes.refuser",
    cible: `compte:${demande.compteNumero}`,
    details: { demandeId: id, motif },
  });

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

// Aperçu dans le navigateur par défaut (ex. image/PDF affichés en ligne, sans
// quitter l'application) ; `?telecharger=1` force le téléchargement classique.
demandesRouter.get("/:id/document", async (c) => {
  const id = Number(c.req.param("id"));
  const db = createDb(c.env.DB);
  const demande = (await db.select().from(demandesPersonnes).where(eq(demandesPersonnes.id, id)).limit(1))[0];
  if (!demande || !demande.documentCheminR2) return c.json({ erreur: "Document introuvable." }, 404);

  const objet = await c.env.DOCUMENTS.get(demande.documentCheminR2);
  if (!objet) return c.json({ erreur: "Fichier introuvable dans le stockage." }, 404);

  const nomFichier = demande.documentNomOriginal ?? "document";
  // Les documents déposés avant l'ajout du type MIME à l'upload n'en ont
  // aucun en métadonnée R2 : on le devine alors depuis l'extension du nom.
  const typeMime = objet.httpMetadata?.contentType || devinerTypeMime(nomFichier);
  const disposition = c.req.query("telecharger") ? "attachment" : "inline";

  return new Response(objet.body as unknown as BodyInit, {
    headers: {
      "Content-Type": typeMime,
      "Content-Disposition": `${disposition}; filename="${nomFichier.replace(/"/g, "")}"`,
    },
  });
});

export default demandesRouter;
