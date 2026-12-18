import { Hono } from "hono";
import { createDb, realisations } from "@asofaso/db";
import { desc, eq } from "drizzle-orm";
import { exigerRole } from "../middleware/roles";
import { consignerAudit } from "../lib/audit";
import type { Env, Variables } from "../types";

const realisationsRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

const exigerEcriture = exigerRole("admin_web", "Administrateur");

realisationsRouter.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const seulementActifs = c.req.query("tous") !== "1";
  const lignes = await db.select().from(realisations).orderBy(desc(realisations.dateRealisation), desc(realisations.creeLe));
  const resultats = seulementActifs ? lignes.filter((r) => r.actif) : lignes;
  return c.json({ resultats });
});

realisationsRouter.post("/", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req
    .json<{ titre?: string; description?: string; dateRealisation?: string; photoCheminR2?: string; lienExterne?: string; ordreAffichage?: number }>()
    .catch(() => ({}) as Record<string, never>);
  if (!body.titre?.trim() || !body.description?.trim()) return c.json({ erreur: "Titre et description sont requis." }, 400);
  if (body.lienExterne && !/^https?:\/\//i.test(body.lienExterne.trim())) {
    return c.json({ erreur: "Le lien doit commencer par http:// ou https://." }, 400);
  }

  const db = createDb(c.env.DB);
  const maintenant = new Date().toISOString();
  const insertion = await db
    .insert(realisations)
    .values({
      titre: body.titre.trim(),
      description: body.description.trim(),
      dateRealisation: body.dateRealisation ?? null,
      photoCheminR2: body.photoCheminR2 ?? null,
      lienExterne: body.lienExterne?.trim() || null,
      ordreAffichage: body.ordreAffichage ?? 0,
      creeLe: maintenant,
    })
    .returning();

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "site.realisation_creer",
    cible: `realisation:${insertion[0]!.id}`,
    details: { titre: body.titre },
  });

  return c.json(insertion[0], 201);
});

realisationsRouter.put("/:id", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req
    .json<{
      titre?: string;
      description?: string;
      dateRealisation?: string | null;
      photoCheminR2?: string | null;
      lienExterne?: string | null;
      ordreAffichage?: number;
      actif?: boolean;
    }>()
    .catch(() => ({}) as Record<string, never>);
  if (body.lienExterne && !/^https?:\/\//i.test(body.lienExterne.trim())) {
    return c.json({ erreur: "Le lien doit commencer par http:// ou https://." }, 400);
  }

  const db = createDb(c.env.DB);
  const existante = (await db.select().from(realisations).where(eq(realisations.id, id)).limit(1))[0];
  if (!existante) return c.json({ erreur: "Réalisation introuvable." }, 404);

  const maj: Record<string, unknown> = {};
  if (body.titre !== undefined) maj.titre = body.titre;
  if (body.description !== undefined) maj.description = body.description;
  if (body.dateRealisation !== undefined) maj.dateRealisation = body.dateRealisation;
  if (body.photoCheminR2 !== undefined) maj.photoCheminR2 = body.photoCheminR2;
  if (body.lienExterne !== undefined) maj.lienExterne = body.lienExterne?.trim() || null;
  if (body.ordreAffichage !== undefined) maj.ordreAffichage = body.ordreAffichage;
  if (body.actif !== undefined) maj.actif = body.actif;

  await db.update(realisations).set(maj).where(eq(realisations.id, id));
  await consignerAudit(c.env.DB, { utilisateurId: utilisateur.id, action: "site.realisation_modifier", cible: `realisation:${id}`, details: maj });

  const apres = (await db.select().from(realisations).where(eq(realisations.id, id)).limit(1))[0];
  return c.json(apres);
});

realisationsRouter.delete("/:id", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));

  const db = createDb(c.env.DB);
  const existante = (await db.select().from(realisations).where(eq(realisations.id, id)).limit(1))[0];
  if (!existante) return c.json({ erreur: "Réalisation introuvable." }, 404);

  await db.delete(realisations).where(eq(realisations.id, id));
  await consignerAudit(c.env.DB, { utilisateurId: utilisateur.id, action: "site.realisation_supprimer", cible: `realisation:${id}` });

  return c.json({ ok: true });
});

export default realisationsRouter;
