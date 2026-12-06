import type { MiddlewareHandler } from "hono";
import { deleteCookie, getCookie } from "hono/cookie";
import { comptes as comptesTable, createDb, sessionsMembre } from "@asofaso/db";
import { eq } from "drizzle-orm";
import type { Env, Variables } from "../types";

// Cookie distinct de celui du personnel (asofaso_session) : les deux
// authentifications sont totalement séparées, jamais de session partagée.
export const SESSION_MEMBRE_COOKIE = "asofaso_session_membre";

export const sessionMembreMiddleware: MiddlewareHandler<{ Bindings: Env; Variables: Variables }> = async (c, next) => {
  c.set("membre", null);
  const jeton = getCookie(c, SESSION_MEMBRE_COOKIE);

  if (jeton) {
    const db = createDb(c.env.DB);
    const lignes = await db
      .select({
        expireLe: sessionsMembre.expireLe,
        compteNumero: comptesTable.numero,
        nomPayeur: comptesTable.nomPayeur,
        prenomsPayeur: comptesTable.prenomsPayeur,
        formule: comptesTable.formule,
      })
      .from(sessionsMembre)
      .innerJoin(comptesTable, eq(sessionsMembre.compteNumero, comptesTable.numero))
      .where(eq(sessionsMembre.id, jeton))
      .limit(1);

    const ligne = lignes[0];
    const maintenant = new Date().toISOString();

    if (ligne && ligne.expireLe > maintenant) {
      c.set("membre", {
        compteNumero: ligne.compteNumero,
        nomPayeur: ligne.nomPayeur,
        prenomsPayeur: ligne.prenomsPayeur,
        formule: ligne.formule,
      });
    } else if (ligne) {
      await db.delete(sessionsMembre).where(eq(sessionsMembre.id, jeton));
      deleteCookie(c, SESSION_MEMBRE_COOKIE, { path: "/" });
    }
  }

  await next();
};
