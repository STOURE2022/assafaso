import { Hono } from "hono";
import { createDb, preferencesAffichage } from "@asofaso/db";
import { eq } from "drizzle-orm";
import type { Env, Variables } from "../types";

const preferences = new Hono<{ Bindings: Env; Variables: Variables }>();

const DEFAUT = { theme: "auto" as const, tailleTexte: "normale" as const, contraste: false };

preferences.get("/", async (c) => {
  const utilisateur = c.get("utilisateur");
  if (!utilisateur) return c.json({ erreur: "Connexion requise." }, 401);

  const db = createDb(c.env.DB);
  const ligne = (
    await db.select().from(preferencesAffichage).where(eq(preferencesAffichage.utilisateurId, utilisateur.id)).limit(1)
  )[0];

  return c.json(ligne ?? { utilisateurId: utilisateur.id, ...DEFAUT, modifieLe: null });
});

preferences.put("/", async (c) => {
  const utilisateur = c.get("utilisateur");
  if (!utilisateur) return c.json({ erreur: "Connexion requise." }, 401);

  const body = await c.req.json<Partial<typeof DEFAUT>>().catch(() => ({}) as Partial<typeof DEFAUT>);
  const db = createDb(c.env.DB);
  const existante = (
    await db.select().from(preferencesAffichage).where(eq(preferencesAffichage.utilisateurId, utilisateur.id)).limit(1)
  )[0];

  const valeurs = {
    theme: body.theme ?? existante?.theme ?? DEFAUT.theme,
    tailleTexte: body.tailleTexte ?? existante?.tailleTexte ?? DEFAUT.tailleTexte,
    contraste: body.contraste ?? existante?.contraste ?? DEFAUT.contraste,
    modifieLe: new Date().toISOString(),
  };

  if (existante) {
    await db.update(preferencesAffichage).set(valeurs).where(eq(preferencesAffichage.utilisateurId, utilisateur.id));
  } else {
    await db.insert(preferencesAffichage).values({ utilisateurId: utilisateur.id, ...valeurs });
  }

  return c.json({ utilisateurId: utilisateur.id, ...valeurs });
});

export default preferences;
