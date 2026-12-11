import { Hono } from "hono";
import { createDb, missions } from "@asofaso/db";
import { asc, eq } from "drizzle-orm";
import { exigerRole } from "../middleware/roles";
import { consignerAudit } from "../lib/audit";
import type { Env, Variables } from "../types";

const missionsRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

const exigerEcriture = exigerRole("admin_web", "Administrateur");

missionsRouter.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const seulementActifs = c.req.query("tous") !== "1";
  const lignes = await db.select().from(missions).orderBy(asc(missions.ordreAffichage));
  const resultats = seulementActifs ? lignes.filter((m) => m.actif) : lignes;
  return c.json({ resultats });
});

missionsRouter.post("/", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req.json<{ titre?: string; description?: string; ordreAffichage?: number }>().catch(() => ({}) as Record<string, never>);
  if (!body.titre?.trim() || !body.description?.trim()) return c.json({ erreur: "Titre et description sont requis." }, 400);

  const db = createDb(c.env.DB);
  const maintenant = new Date().toISOString();
  const insertion = await db
    .insert(missions)
    .values({ titre: body.titre.trim(), description: body.description.trim(), ordreAffichage: body.ordreAffichage ?? 0, creeLe: maintenant })
    .returning();

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "site.mission_creer",
    cible: `mission:${insertion[0]!.id}`,
    details: { titre: body.titre },
  });

  return c.json(insertion[0], 201);
});

missionsRouter.put("/:id", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req
    .json<{ titre?: string; description?: string; ordreAffichage?: number; actif?: boolean }>()
    .catch(() => ({}) as Record<string, never>);

  const db = createDb(c.env.DB);
  const existante = (await db.select().from(missions).where(eq(missions.id, id)).limit(1))[0];
  if (!existante) return c.json({ erreur: "Mission introuvable." }, 404);

  const maj: Record<string, unknown> = {};
  if (body.titre !== undefined) maj.titre = body.titre;
  if (body.description !== undefined) maj.description = body.description;
  if (body.ordreAffichage !== undefined) maj.ordreAffichage = body.ordreAffichage;
  if (body.actif !== undefined) maj.actif = body.actif;

  await db.update(missions).set(maj).where(eq(missions.id, id));
  await consignerAudit(c.env.DB, { utilisateurId: utilisateur.id, action: "site.mission_modifier", cible: `mission:${id}`, details: maj });

  const apres = (await db.select().from(missions).where(eq(missions.id, id)).limit(1))[0];
  return c.json(apres);
});

missionsRouter.delete("/:id", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));

  const db = createDb(c.env.DB);
  const existante = (await db.select().from(missions).where(eq(missions.id, id)).limit(1))[0];
  if (!existante) return c.json({ erreur: "Mission introuvable." }, 404);

  await db.delete(missions).where(eq(missions.id, id));
  await consignerAudit(c.env.DB, { utilisateurId: utilisateur.id, action: "site.mission_supprimer", cible: `mission:${id}` });

  return c.json({ ok: true });
});

export default missionsRouter;
