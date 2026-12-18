import type { Context } from "hono";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { createDb, parametresAssociation, sessions, utilisateurs } from "@asofaso/db";
import { eq } from "drizzle-orm";
import { genererJeton } from "../lib/crypto";
import { genererSecretTotp, urlProvisionnementTotp, verifierCodeTotp } from "../lib/totp";
import { consignerAudit } from "../lib/audit";
import { SESSION_COOKIE } from "../middleware/session";
import type { Env, Variables } from "../types";

const auth = new Hono<{ Bindings: Env; Variables: Variables }>();

const DUREE_VERROU_MS = 15 * 60 * 1000;
const TENTATIVES_MAX = 5;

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

/**
 * Étape 1/2 : si le compte n'a pas encore d'authenticator configuré, génère
 * (ou réutilise) un secret TOTP en attente et renvoie de quoi afficher un QR
 * code ; sinon ne renvoie rien de plus qu'une confirmation — rien à "envoyer",
 * le code est généré par l'appli du personnel (Google/Microsoft Authenticator),
 * jamais par e-mail.
 */
auth.post("/demarrer-connexion", async (c) => {
  const body = await c.req.json<{ email?: string }>().catch(() => ({}) as { email?: string });
  const email = (body.email ?? "").trim().toLowerCase();
  if (!email.includes("@")) return c.json({ erreur: "Adresse e-mail invalide." }, 400);

  const db = createDb(c.env.DB);
  const utilisateur = (await db.select().from(utilisateurs).where(eq(utilisateurs.email, email)).limit(1))[0];
  if (!utilisateur || !utilisateur.actif) return c.json({ erreur: "Compte introuvable ou inactif." }, 404);

  if (utilisateur.verrouConnexionJusqua && utilisateur.verrouConnexionJusqua > new Date().toISOString()) {
    return c.json({ erreur: "Trop de tentatives. Réessayez plus tard ou contactez un administrateur." }, 429);
  }

  // Interrupteur global (Paramètres) : désactivé, on se passe du code — connexion
  // directe sur le seul e-mail, sans toucher à `totpActif`/`totpSecret` pour que
  // la réactivation retombe directement sur l'écran code, jamais un nouveau QR.
  const assoc = (await db.select().from(parametresAssociation).where(eq(parametresAssociation.id, 1)).limit(1))[0];
  if (!assoc?.connexionTotpActif) {
    await ouvrirSession(c, utilisateur);
    return c.json({
      ok: true,
      connecteDirectement: true,
      utilisateur: { id: utilisateur.id, email: utilisateur.email, nom: utilisateur.nom, role: utilisateur.role },
    });
  }

  if (utilisateur.totpActif) {
    return c.json({ ok: true, inscription: false });
  }

  // Compte jamais configuré, ou configuration jamais terminée : on (re)génère
  // un secret tant que `totpActif` n'est pas passé à true par /connexion.
  const secret = genererSecretTotp();
  await db.update(utilisateurs).set({ totpSecret: secret }).where(eq(utilisateurs.id, utilisateur.id));

  return c.json({
    ok: true,
    inscription: true,
    secret,
    otpauthUrl: urlProvisionnementTotp(email, secret),
  });
});

/**
 * Étape 2/2 : vérifie le code à 6 chiffres généré par l'authenticator. Sur un
 * compte en cours de configuration, un code valide confirme aussi
 * l'inscription (`totpActif` passe à true) — pas d'étape de confirmation
 * séparée, cohérent avec "scanner puis entrer le premier code".
 */
auth.post("/connexion", async (c) => {
  const body = await c.req.json<{ email?: string; code?: string }>().catch(() => ({}) as { email?: string; code?: string });
  const email = (body.email ?? "").trim().toLowerCase();
  const code = (body.code ?? "").trim();
  const erreurGenerique = { erreur: "Code invalide." } as const;
  if (!email || !code) return c.json(erreurGenerique, 401);

  const db = createDb(c.env.DB);
  const utilisateur = (await db.select().from(utilisateurs).where(eq(utilisateurs.email, email)).limit(1))[0];
  if (!utilisateur || !utilisateur.actif || !utilisateur.totpSecret) return c.json(erreurGenerique, 401);

  const maintenant = new Date();
  if (utilisateur.verrouConnexionJusqua && utilisateur.verrouConnexionJusqua > maintenant.toISOString()) {
    return c.json({ erreur: "Trop de tentatives. Réessayez plus tard ou contactez un administrateur." }, 429);
  }

  const valide = await verifierCodeTotp(utilisateur.totpSecret, code);
  if (!valide) {
    const tentatives = utilisateur.tentativesConnexion + 1;
    const verrou = tentatives >= TENTATIVES_MAX ? new Date(maintenant.getTime() + DUREE_VERROU_MS).toISOString() : null;
    await db
      .update(utilisateurs)
      .set({ tentativesConnexion: verrou ? 0 : tentatives, verrouConnexionJusqua: verrou })
      .where(eq(utilisateurs.id, utilisateur.id));
    return c.json(erreurGenerique, 401);
  }

  const maj: { tentativesConnexion: number; verrouConnexionJusqua: null; totpActif?: true } = {
    tentativesConnexion: 0,
    verrouConnexionJusqua: null,
  };
  if (!utilisateur.totpActif) {
    maj.totpActif = true;
    await consignerAudit(c.env.DB, { utilisateurId: utilisateur.id, action: "utilisateur.activer_totp" });
  }
  await db.update(utilisateurs).set(maj).where(eq(utilisateurs.id, utilisateur.id));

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
