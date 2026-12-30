import { Hono } from "hono";
import { createDb, sadaqas } from "@asofaso/db";
import { asc, eq } from "drizzle-orm";
import { exigerRole } from "../middleware/roles";
import { consignerAudit } from "../lib/audit";
import type { Env, Variables } from "../types";

const sadaqasRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

const exigerEcriture = exigerRole("admin_web", "Administrateur");

sadaqasRouter.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const seulementActifs = c.req.query("tous") !== "1";
  const lignes = await db.select().from(sadaqas).orderBy(asc(sadaqas.ordreAffichage));
  const resultats = seulementActifs ? lignes.filter((s) => s.actif) : lignes;
  return c.json({ resultats });
});

sadaqasRouter.post("/", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req
    .json<{ titre?: string; photoCheminR2?: string; lienExterne?: string; ordreAffichage?: number }>()
    .catch(() => ({}) as Record<string, never>);
  if (!body.titre?.trim()) return c.json({ erreur: "Titre requis." }, 400);
  if (body.lienExterne && !/^https?:\/\//i.test(body.lienExterne.trim())) {
    return c.json({ erreur: "Le lien doit commencer par http:// ou https://." }, 400);
  }

  const db = createDb(c.env.DB);
  const maintenant = new Date().toISOString();
  const insertion = await db
    .insert(sadaqas)
    .values({
      titre: body.titre.trim(),
      photoCheminR2: body.photoCheminR2 ?? null,
      lienExterne: body.lienExterne?.trim() || null,
      ordreAffichage: body.ordreAffichage ?? 0,
      creeLe: maintenant,
    })
    .returning();

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "site.sadaqa_creer",
    cible: `sadaqa:${insertion[0]!.id}`,
    details: { titre: body.titre },
  });

  return c.json(insertion[0], 201);
});

sadaqasRouter.put("/:id", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req
    .json<{
      titre?: string;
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
  const existante = (await db.select().from(sadaqas).where(eq(sadaqas.id, id)).limit(1))[0];
  if (!existante) return c.json({ erreur: "Sadaqa introuvable." }, 404);

  const maj: Record<string, unknown> = {};
  if (body.titre !== undefined) maj.titre = body.titre;
  if (body.photoCheminR2 !== undefined) maj.photoCheminR2 = body.photoCheminR2;
  if (body.lienExterne !== undefined) maj.lienExterne = body.lienExterne?.trim() || null;
  if (body.ordreAffichage !== undefined) maj.ordreAffichage = body.ordreAffichage;
  if (body.actif !== undefined) maj.actif = body.actif;

  await db.update(sadaqas).set(maj).where(eq(sadaqas.id, id));
  await consignerAudit(c.env.DB, { utilisateurId: utilisateur.id, action: "site.sadaqa_modifier", cible: `sadaqa:${id}`, details: maj });

  const apres = (await db.select().from(sadaqas).where(eq(sadaqas.id, id)).limit(1))[0];
  return c.json(apres);
});

sadaqasRouter.delete("/:id", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));

  const db = createDb(c.env.DB);
  const existante = (await db.select().from(sadaqas).where(eq(sadaqas.id, id)).limit(1))[0];
  if (!existante) return c.json({ erreur: "Sadaqa introuvable." }, 404);

  await db.delete(sadaqas).where(eq(sadaqas.id, id));
  await consignerAudit(c.env.DB, { utilisateurId: utilisateur.id, action: "site.sadaqa_supprimer", cible: `sadaqa:${id}` });

  return c.json({ ok: true });
});

export default sadaqasRouter;
