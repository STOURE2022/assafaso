import { Hono } from "hono";
import { createDb, notifications as notificationsTable, preferencesNotification } from "@asofaso/db";
import { and, desc, eq } from "drizzle-orm";
import { ROLES } from "@asofaso/shared";
import { exigerRole } from "../middleware/roles";
import { CATEGORIES, genererResumeQuotidien, type CategorieNotification } from "../lib/notifications";
import type { Env, Variables } from "../types";

const notificationsRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// Personnel : chaque utilisateur ne voit que ses propres notifications et
// préférences, quel que soit son rôle — exigerRole(...ROLES) n'exige donc
// qu'une session valide, sans restreindre à un rôle particulier.
notificationsRouter.use("*", exigerRole(...ROLES));

notificationsRouter.get("/", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const db = createDb(c.env.DB);
  const lignes = await db
    .select()
    .from(notificationsTable)
    .where(eq(notificationsTable.utilisateurId, utilisateur.id))
    .orderBy(desc(notificationsTable.creeLe))
    .limit(50);

  return c.json({ resultats: lignes, nonLues: lignes.filter((l) => !l.lu).length });
});

notificationsRouter.post("/:id/lu", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const db = createDb(c.env.DB);
  await db
    .update(notificationsTable)
    .set({ lu: true })
    .where(and(eq(notificationsTable.id, id), eq(notificationsTable.utilisateurId, utilisateur.id)));
  return c.json({ ok: true });
});

notificationsRouter.post("/tout-lu", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const db = createDb(c.env.DB);
  await db.update(notificationsTable).set({ lu: true }).where(eq(notificationsTable.utilisateurId, utilisateur.id));
  return c.json({ ok: true });
});

notificationsRouter.get("/preferences", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const db = createDb(c.env.DB);
  const lignes = await db.select().from(preferencesNotification).where(eq(preferencesNotification.utilisateurId, utilisateur.id));
  const parCategorie = new Map(lignes.map((l) => [l.categorie, l]));

  const resultats = (Object.keys(CATEGORIES) as CategorieNotification[])
    .filter((cle) => CATEGORIES[cle].roles.includes(utilisateur.role))
    .map((cle) => {
      const pref = parCategorie.get(cle);
      return {
        categorie: cle,
        titre: CATEGORIES[cle].titre,
        libelleRoles: CATEGORIES[cle].libelleRoles,
        dansApp: pref?.dansApp ?? true,
        push: pref?.push ?? false,
      };
    });

  return c.json({ resultats });
});

notificationsRouter.put("/preferences", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req
    .json<{ categorie?: CategorieNotification; dansApp?: boolean; push?: boolean }>()
    .catch(() => ({}) as Record<string, never>);

  if (!body.categorie || !(body.categorie in CATEGORIES)) return c.json({ erreur: "Catégorie invalide." }, 400);
  if (!CATEGORIES[body.categorie].roles.includes(utilisateur.role)) {
    return c.json({ erreur: "Cette catégorie ne concerne pas votre rôle." }, 403);
  }

  const db = createDb(c.env.DB);
  const existante = (
    await db
      .select()
      .from(preferencesNotification)
      .where(and(eq(preferencesNotification.utilisateurId, utilisateur.id), eq(preferencesNotification.categorie, body.categorie)))
      .limit(1)
  )[0];

  const valeurs = { dansApp: body.dansApp ?? existante?.dansApp ?? true, push: body.push ?? existante?.push ?? false };

  if (existante) {
    await db.update(preferencesNotification).set(valeurs).where(eq(preferencesNotification.id, existante.id));
  } else {
    await db.insert(preferencesNotification).values({ utilisateurId: utilisateur.id, categorie: body.categorie, ...valeurs });
  }

  return c.json({ categorie: body.categorie, ...valeurs });
});

// Déclenchement manuel du résumé quotidien (section 4) — réservé à
// l'Administrateur : utile pour vérifier le contenu avant l'heure du cron, et
// seul recours en local où les Cron Triggers de production ne se déclenchent pas.
notificationsRouter.post("/declencher-resume", exigerRole("Administrateur"), async (c) => {
  const db = createDb(c.env.DB);
  const resultat = await genererResumeQuotidien(db, c.env.DB, c.env);
  return c.json({ ok: true, ...resultat });
});

export default notificationsRouter;
