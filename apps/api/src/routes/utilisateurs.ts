import { Hono } from "hono";
import { createDb, utilisateurs as utilisateursTable } from "@asofaso/db";
import { asc, eq } from "drizzle-orm";
import { ROLES, type Role } from "@asofaso/shared";
import { exigerRole } from "../middleware/roles";
import { consignerAudit } from "../lib/audit";
import type { Env, Variables } from "../types";

const utilisateursRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// Matrice des droits (section 3) : Paramètres, utilisateurs, journal d'audit = Administrateur seul.
utilisateursRouter.use("*", exigerRole("Administrateur"));

// `totpSecret` n'est jamais renvoyé au front, même à un Administrateur : c'est
// un secret cryptographique, pas une donnée d'affichage (seul `totpActif`
// indique si l'authenticator est configuré).
const CHAMPS_PUBLICS = {
  id: utilisateursTable.id,
  email: utilisateursTable.email,
  nom: utilisateursTable.nom,
  role: utilisateursTable.role,
  actif: utilisateursTable.actif,
  totpActif: utilisateursTable.totpActif,
  creeLe: utilisateursTable.creeLe,
};

utilisateursRouter.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const resultats = await db.select(CHAMPS_PUBLICS).from(utilisateursTable).orderBy(asc(utilisateursTable.nom));
  return c.json({ resultats });
});

utilisateursRouter.post("/", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req.json<{ email?: string; nom?: string; role?: string }>().catch(() => ({}) as Record<string, never>);
  const email = (body.email ?? "").trim().toLowerCase();
  const nom = (body.nom ?? "").trim();

  if (!email.includes("@")) return c.json({ erreur: "Adresse e-mail invalide." }, 400);
  if (!nom) return c.json({ erreur: "Le nom est obligatoire." }, 400);
  if (!body.role || !ROLES.includes(body.role as Role)) return c.json({ erreur: "Rôle invalide." }, 400);

  const db = createDb(c.env.DB);
  const existant = (await db.select().from(utilisateursTable).where(eq(utilisateursTable.email, email)).limit(1))[0];
  if (existant) return c.json({ erreur: "Un utilisateur existe déjà avec cet e-mail." }, 409);

  const maintenant = new Date().toISOString();
  const insertion = await db
    .insert(utilisateursTable)
    .values({ email, nom, role: body.role as Role, actif: true, creeLe: maintenant })
    .returning(CHAMPS_PUBLICS);

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "utilisateur.creer",
    cible: `utilisateur:${insertion[0]!.id}`,
    details: { email, nom, role: body.role },
  });

  return c.json(insertion[0], 201);
});

utilisateursRouter.put("/:id", async (c) => {
  const utilisateurConnecte = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req.json<{ nom?: string; role?: string; actif?: boolean }>().catch(() => ({}) as Record<string, never>);

  const db = createDb(c.env.DB);
  const existant = (await db.select().from(utilisateursTable).where(eq(utilisateursTable.id, id)).limit(1))[0];
  if (!existant) return c.json({ erreur: "Utilisateur introuvable." }, 404);

  const maj: Record<string, unknown> = {};
  if (body.nom !== undefined) {
    if (!body.nom.trim()) return c.json({ erreur: "Le nom est obligatoire." }, 400);
    maj.nom = body.nom.trim();
  }
  if (body.role !== undefined) {
    if (!ROLES.includes(body.role as Role)) return c.json({ erreur: "Rôle invalide." }, 400);
    maj.role = body.role;
  }
  if (body.actif !== undefined) maj.actif = body.actif;

  // Jamais de verrouillage complet : il doit toujours rester au moins un
  // Administrateur actif pour pouvoir gérer les comptes du personnel ensuite.
  const perdLeStatutAdministrateurActif =
    existant.role === "Administrateur" &&
    existant.actif &&
    ((maj.role !== undefined && maj.role !== "Administrateur") || maj.actif === false);
  if (perdLeStatutAdministrateurActif) {
    const tous = await db.select().from(utilisateursTable);
    const resteUnAutreAdmin = tous.some((u) => u.id !== id && u.role === "Administrateur" && u.actif);
    if (!resteUnAutreAdmin) {
      return c.json({ erreur: "Impossible : il doit rester au moins un Administrateur actif." }, 409);
    }
  }

  await db.update(utilisateursTable).set(maj).where(eq(utilisateursTable.id, id));

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateurConnecte.id,
    action: "utilisateur.modifier",
    cible: `utilisateur:${id}`,
    details: maj,
  });

  const apres = (await db.select(CHAMPS_PUBLICS).from(utilisateursTable).where(eq(utilisateursTable.id, id)).limit(1))[0];
  return c.json(apres);
});

// Perte du téléphone/authenticator (section 9) : efface la configuration TOTP
// pour forcer un nouveau scan de QR code à la prochaine connexion. Ne
// déconnecte pas les sessions déjà ouvertes ailleurs.
utilisateursRouter.post("/:id/reinitialiser-totp", async (c) => {
  const utilisateurConnecte = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));

  const db = createDb(c.env.DB);
  const existant = (await db.select().from(utilisateursTable).where(eq(utilisateursTable.id, id)).limit(1))[0];
  if (!existant) return c.json({ erreur: "Utilisateur introuvable." }, 404);

  await db
    .update(utilisateursTable)
    .set({ totpSecret: null, totpActif: false, tentativesConnexion: 0, verrouConnexionJusqua: null })
    .where(eq(utilisateursTable.id, id));

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateurConnecte.id,
    action: "utilisateur.reinitialiser_totp",
    cible: `utilisateur:${id}`,
  });

  const apres = (await db.select(CHAMPS_PUBLICS).from(utilisateursTable).where(eq(utilisateursTable.id, id)).limit(1))[0];
  return c.json(apres);
});

export default utilisateursRouter;
