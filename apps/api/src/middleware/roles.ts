import type { MiddlewareHandler } from "hono";
import type { Role } from "@asofaso/shared";
import type { Env, Variables } from "../types";

export function exigerRole(...roles: Role[]): MiddlewareHandler<{ Bindings: Env; Variables: Variables }> {
  return async (c, next) => {
    const utilisateur = c.get("utilisateur");
    if (!utilisateur) return c.json({ erreur: "Connexion requise." }, 401);
    if (!roles.includes(utilisateur.role)) {
      return c.json({ erreur: "Accès refusé pour votre rôle." }, 403);
    }
    await next();
  };
}
