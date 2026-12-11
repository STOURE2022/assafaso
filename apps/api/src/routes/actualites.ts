import { Hono } from "hono";
import { actualites, createDb } from "@asofaso/db";
import { desc, eq } from "drizzle-orm";
import { exigerRole } from "../middleware/roles";
import { consignerAudit } from "../lib/audit";
import type { Env, Variables } from "../types";

const actualitesRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

const exigerEcriture = exigerRole("admin_web", "Administrateur");

function slugifier(titre: string): string {
  return titre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

// Lecture publique : par défaut seules les actualités "Publiee" sont visibles ;
// ?tous=1 (réservé à admin_web/Administrateur, pour la gestion des brouillons)
// montre aussi les brouillons.
actualitesRouter.get("/", async (c) => {
  const voirTous = c.req.query("tous") === "1";
  if (voirTous) {
    const utilisateur = c.get("utilisateur");
    if (!utilisateur) return c.json({ erreur: "Connexion requise." }, 401);
    if (!["admin_web", "Administrateur"].includes(utilisateur.role)) return c.json({ erreur: "Accès refusé pour votre rôle." }, 403);
  }

  const db = createDb(c.env.DB);
  const lignes = await db.select().from(actualites).orderBy(desc(actualites.publieLe), desc(actualites.creeLe));
  const resultats = voirTous ? lignes : lignes.filter((a) => a.statut === "Publiee");
  return c.json({ resultats });
});

actualitesRouter.get("/:slug", async (c) => {
  const slug = c.req.param("slug");
  const db = createDb(c.env.DB);
  const ligne = (await db.select().from(actualites).where(eq(actualites.slug, slug)).limit(1))[0];
  if (!ligne || ligne.statut !== "Publiee") return c.json({ erreur: "Actualité introuvable." }, 404);
  return c.json(ligne);
});

actualitesRouter.post("/", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req
    .json<{ titre?: string; resume?: string; contenu?: string; photoCheminR2?: string; statut?: string }>()
    .catch(() => ({}) as Record<string, never>);
  if (!body.titre?.trim() || !body.resume?.trim() || !body.contenu?.trim()) {
    return c.json({ erreur: "Titre, résumé et contenu sont requis." }, 400);
  }
  const statut = body.statut === "Publiee" ? "Publiee" : "Brouillon";

  const db = createDb(c.env.DB);
  const slugBase = slugifier(body.titre);
  let slug = slugBase;
  let suffixe = 2;
  while ((await db.select().from(actualites).where(eq(actualites.slug, slug)).limit(1))[0]) {
    slug = `${slugBase}-${suffixe}`;
    suffixe++;
  }

  const maintenant = new Date().toISOString();
  const insertion = await db
    .insert(actualites)
    .values({
      titre: body.titre.trim(),
      slug,
      resume: body.resume.trim(),
      contenu: body.contenu.trim(),
      photoCheminR2: body.photoCheminR2 ?? null,
      statut,
      publieLe: statut === "Publiee" ? maintenant : null,
      creeLe: maintenant,
    })
    .returning();

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "site.actualite_creer",
    cible: `actualite:${insertion[0]!.id}`,
    details: { titre: body.titre, statut },
  });

  return c.json(insertion[0], 201);
});

actualitesRouter.put("/:id", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req
    .json<{ titre?: string; resume?: string; contenu?: string; photoCheminR2?: string | null; statut?: string }>()
    .catch(() => ({}) as Record<string, never>);

  const db = createDb(c.env.DB);
  const existante = (await db.select().from(actualites).where(eq(actualites.id, id)).limit(1))[0];
  if (!existante) return c.json({ erreur: "Actualité introuvable." }, 404);

  const maj: Record<string, unknown> = {};
  if (body.titre !== undefined) maj.titre = body.titre;
  if (body.resume !== undefined) maj.resume = body.resume;
  if (body.contenu !== undefined) maj.contenu = body.contenu;
  if (body.photoCheminR2 !== undefined) maj.photoCheminR2 = body.photoCheminR2;
  if (body.statut !== undefined) {
    if (body.statut !== "Brouillon" && body.statut !== "Publiee") return c.json({ erreur: "Statut invalide." }, 400);
    maj.statut = body.statut;
    if (body.statut === "Publiee" && !existante.publieLe) maj.publieLe = new Date().toISOString();
  }

  await db.update(actualites).set(maj).where(eq(actualites.id, id));
  await consignerAudit(c.env.DB, { utilisateurId: utilisateur.id, action: "site.actualite_modifier", cible: `actualite:${id}`, details: maj });

  const apres = (await db.select().from(actualites).where(eq(actualites.id, id)).limit(1))[0];
  return c.json(apres);
});

actualitesRouter.delete("/:id", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));

  const db = createDb(c.env.DB);
  const existante = (await db.select().from(actualites).where(eq(actualites.id, id)).limit(1))[0];
  if (!existante) return c.json({ erreur: "Actualité introuvable." }, 404);

  await db.delete(actualites).where(eq(actualites.id, id));
  await consignerAudit(c.env.DB, { utilisateurId: utilisateur.id, action: "site.actualite_supprimer", cible: `actualite:${id}` });

  return c.json({ ok: true });
});

export default actualitesRouter;
