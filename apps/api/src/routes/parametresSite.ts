import { Hono } from "hono";
import { createDb, parametresSite } from "@asofaso/db";
import { eq } from "drizzle-orm";
import { exigerRole } from "../middleware/roles";
import { consignerAudit } from "../lib/audit";
import type { Env, Variables } from "../types";

const parametresSiteRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

const exigerEcriture = exigerRole("admin_web", "Administrateur");

function versReponse(ligne: typeof parametresSite.$inferSelect | undefined) {
  return {
    photoAccueilCheminR2: ligne?.photoAccueilCheminR2 ?? null,
    logoCheminR2: ligne?.logoCheminR2 ?? null,
  };
}

parametresSiteRouter.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const ligne = (await db.select().from(parametresSite).where(eq(parametresSite.id, 1)).limit(1))[0];
  return c.json(versReponse(ligne));
});

// Mise à jour partielle : seuls les champs présents dans le body sont modifiés,
// pour ne jamais effacer la photo d'accueil en changeant seulement le logo (ou l'inverse).
parametresSiteRouter.put("/", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req
    .json<{ photoAccueilCheminR2?: string | null; logoCheminR2?: string | null }>()
    .catch(() => ({}) as { photoAccueilCheminR2?: string | null; logoCheminR2?: string | null });

  const db = createDb(c.env.DB);
  const existant = (await db.select().from(parametresSite).where(eq(parametresSite.id, 1)).limit(1))[0];
  const maintenant = new Date().toISOString();

  const maj: Record<string, unknown> = { modifieLe: maintenant };
  if ("photoAccueilCheminR2" in body) maj.photoAccueilCheminR2 = body.photoAccueilCheminR2 ?? null;
  if ("logoCheminR2" in body) maj.logoCheminR2 = body.logoCheminR2 ?? null;

  if (existant) {
    await db.update(parametresSite).set(maj).where(eq(parametresSite.id, 1));
  } else {
    await db.insert(parametresSite).values({ id: 1, ...maj });
  }

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "site.parametres_modifier",
    cible: "parametres_site",
    details: maj,
  });

  const apres = (await db.select().from(parametresSite).where(eq(parametresSite.id, 1)).limit(1))[0];
  return c.json(versReponse(apres));
});

export default parametresSiteRouter;
