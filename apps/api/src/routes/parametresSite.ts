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
    videoAccueilCheminR2: ligne?.videoAccueilCheminR2 ?? null,
    logoCheminR2: ligne?.logoCheminR2 ?? null,
    facebookUrl: ligne?.facebookUrl ?? null,
    twitterUrl: ligne?.twitterUrl ?? null,
    instagramUrl: ligne?.instagramUrl ?? null,
    tiktokUrl: ligne?.tiktokUrl ?? null,
    youtubeUrl: ligne?.youtubeUrl ?? null,
    celluleVeilleDisponibilite: ligne?.celluleVeilleDisponibilite ?? "24h/24 et 7j/7",
    celluleVeilleSoutien: ligne?.celluleVeilleSoutien ?? "physique,moral,matériel",
    celluleVeilleContact1Nom: ligne?.celluleVeilleContact1Nom ?? null,
    celluleVeilleContact1Tel: ligne?.celluleVeilleContact1Tel ?? null,
    celluleVeilleContact2Nom: ligne?.celluleVeilleContact2Nom ?? null,
    celluleVeilleContact2Tel: ligne?.celluleVeilleContact2Tel ?? null,
  };
}

interface CorpsParametresSite {
  photoAccueilCheminR2?: string | null;
  videoAccueilCheminR2?: string | null;
  logoCheminR2?: string | null;
  facebookUrl?: string | null;
  twitterUrl?: string | null;
  instagramUrl?: string | null;
  tiktokUrl?: string | null;
  youtubeUrl?: string | null;
  celluleVeilleDisponibilite?: string | null;
  celluleVeilleSoutien?: string | null;
  celluleVeilleContact1Nom?: string | null;
  celluleVeilleContact1Tel?: string | null;
  celluleVeilleContact2Nom?: string | null;
  celluleVeilleContact2Tel?: string | null;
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
  const body = await c.req.json<CorpsParametresSite>().catch(() => ({}) as CorpsParametresSite);

  const db = createDb(c.env.DB);
  const existant = (await db.select().from(parametresSite).where(eq(parametresSite.id, 1)).limit(1))[0];
  const maintenant = new Date().toISOString();

  const maj: Record<string, unknown> = { modifieLe: maintenant };
  if ("photoAccueilCheminR2" in body) maj.photoAccueilCheminR2 = body.photoAccueilCheminR2 ?? null;
  if ("videoAccueilCheminR2" in body) maj.videoAccueilCheminR2 = body.videoAccueilCheminR2 ?? null;
  if ("logoCheminR2" in body) maj.logoCheminR2 = body.logoCheminR2 ?? null;
  if ("facebookUrl" in body) maj.facebookUrl = body.facebookUrl ?? null;
  if ("twitterUrl" in body) maj.twitterUrl = body.twitterUrl ?? null;
  if ("instagramUrl" in body) maj.instagramUrl = body.instagramUrl ?? null;
  if ("tiktokUrl" in body) maj.tiktokUrl = body.tiktokUrl ?? null;
  if ("youtubeUrl" in body) maj.youtubeUrl = body.youtubeUrl ?? null;
  if ("celluleVeilleDisponibilite" in body) maj.celluleVeilleDisponibilite = body.celluleVeilleDisponibilite || "24h/24 et 7j/7";
  if ("celluleVeilleSoutien" in body) maj.celluleVeilleSoutien = body.celluleVeilleSoutien || "physique,moral,matériel";
  if ("celluleVeilleContact1Nom" in body) maj.celluleVeilleContact1Nom = body.celluleVeilleContact1Nom ?? null;
  if ("celluleVeilleContact1Tel" in body) maj.celluleVeilleContact1Tel = body.celluleVeilleContact1Tel ?? null;
  if ("celluleVeilleContact2Nom" in body) maj.celluleVeilleContact2Nom = body.celluleVeilleContact2Nom ?? null;
  if ("celluleVeilleContact2Tel" in body) maj.celluleVeilleContact2Tel = body.celluleVeilleContact2Tel ?? null;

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
