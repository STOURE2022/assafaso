import type { Context } from "hono";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { codesConnexion, createDb, sessions, utilisateurs } from "@asofaso/db";
import { and, desc, eq, gt } from "drizzle-orm";
import { genererCode6, genererJeton, sha256Hex } from "../lib/crypto";
import { ConsoleEmailSender } from "../lib/email";
import { consignerAudit } from "../lib/audit";
import { SESSION_COOKIE } from "../middleware/session";
import type { Env, Variables } from "../types";

const emailSender = new ConsoleEmailSender();
const auth = new Hono<{ Bindings: Env; Variables: Variables }>();

async function ouvrirSession(
  c: Context<{ Bindings: Env; Variables: Variables }>,
  utilisateur: { id: number; email: string; nom: string; role: string }
) {
  const db = createDb(c.env.DB);
  const maintenant = new Date();
  const jeton = genererJeton();
  await db.insert(sessions).values({
    id: jeton,
    utilisateurId: utilisateur.id,
    expireLe: new Date(maintenant.getTime() + 12 * 60 * 60 * 1000).toISOString(),
    creeLe: maintenant.toISOString(),
  });
  setCookie(c, SESSION_COOKIE, jeton, {
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
    path: "/",
    maxAge: 12 * 60 * 60,
  });
  await consignerAudit(c.env.DB, { utilisateurId: utilisateur.id, action: "connexion.reussie" });
}

auth.post("/demander-code", async (c) => {
  const body = await c.req.json<{ email?: string }>().catch(() => ({}) as { email?: string });
  const email = (body.email ?? "").trim().toLowerCase();
  if (!email.includes("@")) return c.json({ erreur: "Adresse e-mail invalide." }, 400);

  const db = createDb(c.env.DB);
  const utilisateur = (await db.select().from(utilisateurs).where(eq(utilisateurs.email, email)).limit(1))[0];

  // Réponse générique systématique : ne révèle jamais si l'e-mail existe (anti-énumération).
  if (!utilisateur || !utilisateur.actif) return c.json({ ok: true });

  // Mode développement (section 9) : connexion directe sans code, à la demande
  // explicite de l'utilisateur. À remettre à "false" avant tout accès réel.
  if (c.env.AUTH_CODE_DESACTIVE === "true") {
    await ouvrirSession(c, utilisateur);
    return c.json({
      ok: true,
      connecteDirectement: true,
      utilisateur: { id: utilisateur.id, email: utilisateur.email, nom: utilisateur.nom, role: utilisateur.role },
    });
  }

  const il_y_a_15_min = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const recents = await db
    .select()
    .from(codesConnexion)
    .where(and(eq(codesConnexion.email, email), gt(codesConnexion.creeLe, il_y_a_15_min)));
  if (recents.length >= 5) return c.json({ ok: true });

  const code = genererCode6();
  const codeHache = await sha256Hex(code);
  const maintenant = new Date();
  await db.insert(codesConnexion).values({
    email,
    codeHache,
    expireLe: new Date(maintenant.getTime() + 10 * 60 * 1000).toISOString(),
    creeLe: maintenant.toISOString(),
  });
  await emailSender.envoyerCodeConnexion(email, code);

  return c.json({ ok: true });
});

auth.post("/verifier-code", async (c) => {
  const body = await c.req.json<{ email?: string; code?: string }>().catch(() => ({}) as { email?: string; code?: string });
  const email = (body.email ?? "").trim().toLowerCase();
  const code = (body.code ?? "").trim();
  if (!email || !code) return c.json({ erreur: "E-mail et code requis." }, 400);

  const db = createDb(c.env.DB);
  const utilisateur = (await db.select().from(utilisateurs).where(eq(utilisateurs.email, email)).limit(1))[0];
  if (!utilisateur || !utilisateur.actif) return c.json({ erreur: "Code invalide ou expiré." }, 401);

  const demande = (
    await db
      .select()
      .from(codesConnexion)
      .where(and(eq(codesConnexion.email, email), eq(codesConnexion.utilise, false)))
      .orderBy(desc(codesConnexion.creeLe))
      .limit(1)
  )[0];

  const maintenant = new Date();
  if (!demande || demande.expireLe < maintenant.toISOString()) {
    return c.json({ erreur: "Code invalide ou expiré." }, 401);
  }
  if (demande.tentatives >= 5) {
    return c.json({ erreur: "Trop de tentatives. Demandez un nouveau code." }, 429);
  }

  const codeHache = await sha256Hex(code);
  if (codeHache !== demande.codeHache) {
    await db
      .update(codesConnexion)
      .set({ tentatives: demande.tentatives + 1 })
      .where(eq(codesConnexion.id, demande.id));
    return c.json({ erreur: "Code invalide ou expiré." }, 401);
  }

  await db.update(codesConnexion).set({ utilise: true }).where(eq(codesConnexion.id, demande.id));

  await ouvrirSession(c, utilisateur);

  return c.json({
    ok: true,
    utilisateur: { id: utilisateur.id, email: utilisateur.email, nom: utilisateur.nom, role: utilisateur.role },
  });
});

auth.post("/deconnexion", async (c) => {
  const jeton = getCookie(c, SESSION_COOKIE);
  if (jeton) {
    const db = createDb(c.env.DB);
    await db.delete(sessions).where(eq(sessions.id, jeton));
  }
  deleteCookie(c, SESSION_COOKIE, { path: "/" });
  return c.json({ ok: true });
});

export default auth;
