import { Hono } from "hono";
import {
  assemblees,
  assembleesOrdreDuJour,
  assembleesPresences,
  comptes as comptesTable,
  createDb,
} from "@asofaso/db";
import { asc, desc, eq } from "drizzle-orm";
import { exigerRole } from "../middleware/roles";
import { consignerAudit } from "../lib/audit";
import { notifierTousMembresActifs } from "../lib/notifications";
import type { Env, Variables } from "../types";

const assembleesRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// Matrice des droits (section 3) : Administrateur et Secrétaire en écriture,
// Trésorier et Lecture seule en lecture, Comptable sans accès du tout.
assembleesRouter.use("*", exigerRole("Administrateur", "Tresorier", "Secretaire", "LectureSeule"));
const exigerEcriture = exigerRole("Administrateur", "Secretaire");

assembleesRouter.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const lignes = await db.select().from(assemblees).orderBy(desc(assemblees.date));
  return c.json({ resultats: lignes });
});

assembleesRouter.post("/", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req
    .json<{ titre?: string; date?: string; lieu?: string }>()
    .catch(() => ({}) as { titre?: string; date?: string; lieu?: string });
  if (!body.titre || !body.date) return c.json({ erreur: "Titre et date sont requis." }, 400);

  const db = createDb(c.env.DB);
  const maintenant = new Date().toISOString();
  const insertion = await db
    .insert(assemblees)
    .values({ titre: body.titre, date: body.date, lieu: body.lieu ?? null, creePar: utilisateur.id, creeLe: maintenant })
    .returning();

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "assemblee.creer",
    cible: `assemblee:${insertion[0]!.id}`,
    details: { titre: body.titre, date: body.date },
  });

  const dateLibelle = new Date(body.date).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" });
  await notifierTousMembresActifs(
    db,
    c.env,
    `Nouvelle assemblée : ${body.titre}`,
    `Le ${dateLibelle}${body.lieu ? ` · ${body.lieu}` : ""}. Plus de détails dans votre espace adhérent.`
  );

  return c.json(insertion[0], 201);
});

assembleesRouter.get("/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const db = createDb(c.env.DB);

  const assemblee = (await db.select().from(assemblees).where(eq(assemblees.id, id)).limit(1))[0];
  if (!assemblee) return c.json({ erreur: "Assemblée introuvable." }, 404);

  const pointsOrdreJour = await db
    .select()
    .from(assembleesOrdreDuJour)
    .where(eq(assembleesOrdreDuJour.assembleeId, id))
    .orderBy(asc(assembleesOrdreDuJour.ordre));
  const presences = await db.select().from(assembleesPresences).where(eq(assembleesPresences.assembleeId, id));

  return c.json({ assemblee, pointsOrdreJour, presences });
});

assembleesRouter.put("/:id", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req
    .json<{ titre?: string; date?: string; lieu?: string; statut?: string; compteRendu?: string }>()
    .catch(() => ({}) as Record<string, never>);

  const STATUTS = ["Planifiée", "Tenue", "Annulée"] as const;
  const db = createDb(c.env.DB);
  const existante = (await db.select().from(assemblees).where(eq(assemblees.id, id)).limit(1))[0];
  if (!existante) return c.json({ erreur: "Assemblée introuvable." }, 404);

  const maj: Record<string, unknown> = { modifieLe: new Date().toISOString() };
  if (body.titre !== undefined) maj.titre = body.titre;
  if (body.date !== undefined) maj.date = body.date;
  if (body.lieu !== undefined) maj.lieu = body.lieu;
  if (body.compteRendu !== undefined) maj.compteRendu = body.compteRendu;
  if (body.statut !== undefined) {
    if (!STATUTS.includes(body.statut as (typeof STATUTS)[number])) return c.json({ erreur: "Statut invalide." }, 400);
    maj.statut = body.statut;
  }

  await db.update(assemblees).set(maj).where(eq(assemblees.id, id));

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "assemblee.modifier",
    cible: `assemblee:${id}`,
    details: maj,
  });

  const apres = (await db.select().from(assemblees).where(eq(assemblees.id, id)).limit(1))[0];
  return c.json(apres);
});

assembleesRouter.post("/:id/ordre-du-jour", exigerEcriture, async (c) => {
  const id = Number(c.req.param("id"));
  const body = await c.req.json<{ texte?: string }>().catch(() => ({}) as { texte?: string });
  if (!body.texte || !body.texte.trim()) return c.json({ erreur: "Le texte du point est obligatoire." }, 400);

  const db = createDb(c.env.DB);
  const assemblee = (await db.select().from(assemblees).where(eq(assemblees.id, id)).limit(1))[0];
  if (!assemblee) return c.json({ erreur: "Assemblée introuvable." }, 404);

  const existants = await db.select().from(assembleesOrdreDuJour).where(eq(assembleesOrdreDuJour.assembleeId, id));
  const ordre = existants.length + 1;
  await db.insert(assembleesOrdreDuJour).values({ assembleeId: id, ordre, texte: body.texte.trim() });

  return c.json({ ok: true }, 201);
});

assembleesRouter.post("/:id/presences", exigerEcriture, async (c) => {
  const id = Number(c.req.param("id"));
  const body = await c.req.json<{ identifiant?: string }>().catch(() => ({}) as { identifiant?: string });
  const valeur = (body.identifiant ?? "").trim();
  if (!valeur) return c.json({ erreur: "N° de compte ou nom requis." }, 400);

  const db = createDb(c.env.DB);
  const assemblee = (await db.select().from(assemblees).where(eq(assemblees.id, id)).limit(1))[0];
  if (!assemblee) return c.json({ erreur: "Assemblée introuvable." }, 404);

  let nom = valeur;
  let compteNumero: number | null = null;
  if (/^\d+$/.test(valeur)) {
    const compte = (await db.select().from(comptesTable).where(eq(comptesTable.numero, Number(valeur))).limit(1))[0];
    if (compte) {
      compteNumero = compte.numero;
      nom = `${compte.nomPayeur} ${compte.prenomsPayeur}`;
    }
  }

  const maintenant = new Date().toISOString();
  await db.insert(assembleesPresences).values({ assembleeId: id, nom, compteNumero, creeLe: maintenant });

  return c.json({ ok: true }, 201);
});

export default assembleesRouter;
