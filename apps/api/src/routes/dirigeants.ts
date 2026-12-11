import { Hono } from "hono";
import { createDb, dirigeants } from "@asofaso/db";
import { asc, eq } from "drizzle-orm";
import { exigerRole } from "../middleware/roles";
import { consignerAudit } from "../lib/audit";
import type { Env, Variables } from "../types";

const dirigeantsRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// Lecture publique (site vitrine, sans session) ; écriture réservée au
// nouveau rôle admin_web et à l'Administrateur (jamais Trésorier/Secrétaire/
// Comptable/Lecture seule, qui n'ont rien à faire sur le contenu du site).
const exigerEcriture = exigerRole("admin_web", "Administrateur");

dirigeantsRouter.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const seulementActifs = c.req.query("tous") !== "1";
  const lignes = await db.select().from(dirigeants).orderBy(asc(dirigeants.ordreAffichage));
  const resultats = seulementActifs ? lignes.filter((d) => d.actif) : lignes;
  return c.json({ resultats });
});

dirigeantsRouter.post("/", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req
    .json<{ nom?: string; prenom?: string; fonction?: string; ordreAffichage?: number; photoCheminR2?: string }>()
    .catch(() => ({}) as Record<string, never>);
  if (!body.nom?.trim() || !body.prenom?.trim() || !body.fonction?.trim()) {
    return c.json({ erreur: "Nom, prénom et fonction sont requis." }, 400);
  }

  const db = createDb(c.env.DB);
  const maintenant = new Date().toISOString();
  const insertion = await db
    .insert(dirigeants)
    .values({
      nom: body.nom.trim(),
      prenom: body.prenom.trim(),
      fonction: body.fonction.trim(),
      ordreAffichage: body.ordreAffichage ?? 0,
      photoCheminR2: body.photoCheminR2 ?? null,
      creeLe: maintenant,
    })
    .returning();

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "site.dirigeant_creer",
    cible: `dirigeant:${insertion[0]!.id}`,
    details: { nom: body.nom, fonction: body.fonction },
  });

  return c.json(insertion[0], 201);
});

dirigeantsRouter.put("/:id", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req
    .json<{ nom?: string; prenom?: string; fonction?: string; ordreAffichage?: number; photoCheminR2?: string | null; actif?: boolean }>()
    .catch(() => ({}) as Record<string, never>);

  const db = createDb(c.env.DB);
  const existant = (await db.select().from(dirigeants).where(eq(dirigeants.id, id)).limit(1))[0];
  if (!existant) return c.json({ erreur: "Dirigeant introuvable." }, 404);

  const maj: Record<string, unknown> = {};
  if (body.nom !== undefined) maj.nom = body.nom;
  if (body.prenom !== undefined) maj.prenom = body.prenom;
  if (body.fonction !== undefined) maj.fonction = body.fonction;
  if (body.ordreAffichage !== undefined) maj.ordreAffichage = body.ordreAffichage;
  if (body.photoCheminR2 !== undefined) maj.photoCheminR2 = body.photoCheminR2;
  if (body.actif !== undefined) maj.actif = body.actif;

  await db.update(dirigeants).set(maj).where(eq(dirigeants.id, id));
  await consignerAudit(c.env.DB, { utilisateurId: utilisateur.id, action: "site.dirigeant_modifier", cible: `dirigeant:${id}`, details: maj });

  const apres = (await db.select().from(dirigeants).where(eq(dirigeants.id, id)).limit(1))[0];
  return c.json(apres);
});

dirigeantsRouter.delete("/:id", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));

  const db = createDb(c.env.DB);
  const existant = (await db.select().from(dirigeants).where(eq(dirigeants.id, id)).limit(1))[0];
  if (!existant) return c.json({ erreur: "Dirigeant introuvable." }, 404);

  await db.delete(dirigeants).where(eq(dirigeants.id, id));
  await consignerAudit(c.env.DB, { utilisateurId: utilisateur.id, action: "site.dirigeant_supprimer", cible: `dirigeant:${id}` });

  return c.json({ ok: true });
});

export default dirigeantsRouter;
