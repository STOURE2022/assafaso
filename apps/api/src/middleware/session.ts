import type { MiddlewareHandler } from "hono";
import { deleteCookie, getCookie } from "hono/cookie";
import { createDb, sessions, utilisateurs } from "@asofaso/db";
import { eq } from "drizzle-orm";
import type { Env, Variables } from "../types";

export const SESSION_COOKIE = "asofaso_session";

export const sessionMiddleware: MiddlewareHandler<{ Bindings: Env; Variables: Variables }> = async (c, next) => {
  c.set("utilisateur", null);
  const jeton = getCookie(c, SESSION_COOKIE);

  if (jeton) {
    const db = createDb(c.env.DB);
    const lignes = await db
      .select({
        expireLe: sessions.expireLe,
        utilisateurId: utilisateurs.id,
        email: utilisateurs.email,
        nom: utilisateurs.nom,
        role: utilisateurs.role,
        actif: utilisateurs.actif,
      })
      .from(sessions)
      .innerJoin(utilisateurs, eq(sessions.utilisateurId, utilisateurs.id))
      .where(eq(sessions.id, jeton))
      .limit(1);

    const ligne = lignes[0];
    const maintenant = new Date().toISOString();

    if (ligne && ligne.actif && ligne.expireLe > maintenant) {
      c.set("utilisateur", {
        id: ligne.utilisateurId,
        email: ligne.email,
        nom: ligne.nom,
        role: ligne.role,
      });
    } else if (ligne) {
      await db.delete(sessions).where(eq(sessions.id, jeton));
      deleteCookie(c, SESSION_COOKIE, { path: "/" });
    }
  }

  await next();
};
