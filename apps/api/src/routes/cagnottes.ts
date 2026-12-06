import { Hono } from "hono";
import {
  cagnottes,
  cagnottesContributions,
  comptes as comptesTable,
  createDb,
  dossiersDeces,
  personnes as personnesTable,
} from "@asofaso/db";
import { desc, eq } from "drizzle-orm";
import { exigerRole } from "../middleware/roles";
import { consignerAudit } from "../lib/audit";
import type { Env, Variables } from "../types";

const cagnottesRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// Matrice des droits (section 3) : Administrateur et Trésorier en écriture,
// Secrétaire et Comptable en lecture, Lecture seule sans aucun accès.
cagnottesRouter.use("*", exigerRole("Administrateur", "Tresorier", "Secretaire", "Comptable"));
const exigerEcriture = exigerRole("Administrateur", "Tresorier");

const MODES = ["Especes", "Virement", "Wero", "Cheque", "Carte", "Autre"] as const;

cagnottesRouter.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const lignes = await db.select().from(cagnottes).orderBy(desc(cagnottes.creeLe));

  const contributions = await db
    .select({ cagnotteId: cagnottesContributions.cagnotteId, montant: cagnottesContributions.montant })
    .from(cagnottesContributions);
  const parCagnotte = new Map<number, { collecte: number; nombre: number }>();
  for (const ct of contributions) {
    const agg = parCagnotte.get(ct.cagnotteId) ?? { collecte: 0, nombre: 0 };
    agg.collecte += ct.montant;
    agg.nombre += 1;
    parCagnotte.set(ct.cagnotteId, agg);
  }

  const dossiers = await db
    .select({ id: dossiersDeces.id, personneId: dossiersDeces.personneId })
    .from(dossiersDeces);
  const personnesParId = new Map(
    (await db.select().from(personnesTable)).map((p) => [p.id, p])
  );
  const nomDossier = new Map(
    dossiers.map((d) => {
      const p = personnesParId.get(d.personneId);
      return [d.id, p ? `${p.nom} ${p.prenom}` : null];
    })
  );

  const resultats = lignes.map((l) => {
    const agg = parCagnotte.get(l.id) ?? { collecte: 0, nombre: 0 };
    return {
      ...l,
      collecte: agg.collecte,
      nbContributions: agg.nombre,
      dossierDecesNom: l.dossierDecesId ? (nomDossier.get(l.dossierDecesId) ?? null) : null,
    };
  });

  return c.json({ resultats });
});

cagnottesRouter.post("/", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req
    .json<{ titre?: string; description?: string; objectif?: number; dossierDecesId?: number }>()
    .catch(() => ({}) as Record<string, never>);
  if (!body.titre || !body.titre.trim()) return c.json({ erreur: "Le titre est obligatoire." }, 400);

  const db = createDb(c.env.DB);
  const maintenant = new Date().toISOString();
  const insertion = await db
    .insert(cagnottes)
    .values({
      titre: body.titre.trim(),
      description: body.description ?? null,
      objectif: body.objectif ?? null,
      dossierDecesId: body.dossierDecesId ?? null,
      creePar: utilisateur.id,
      creeLe: maintenant,
    })
    .returning();

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "cagnotte.creer",
    cible: `cagnotte:${insertion[0]!.id}`,
    details: { titre: body.titre },
  });

  return c.json(insertion[0], 201);
});

cagnottesRouter.get("/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const db = createDb(c.env.DB);

  const cagnotte = (await db.select().from(cagnottes).where(eq(cagnottes.id, id)).limit(1))[0];
  if (!cagnotte) return c.json({ erreur: "Cagnotte introuvable." }, 404);

  const contributions = await db
    .select()
    .from(cagnottesContributions)
    .where(eq(cagnottesContributions.cagnotteId, id))
    .orderBy(desc(cagnottesContributions.creeLe));

  let dossierDecesNom: string | null = null;
  if (cagnotte.dossierDecesId) {
    const dossier = (await db.select().from(dossiersDeces).where(eq(dossiersDeces.id, cagnotte.dossierDecesId)).limit(1))[0];
    if (dossier) {
      const personne = (await db.select().from(personnesTable).where(eq(personnesTable.id, dossier.personneId)).limit(1))[0];
      dossierDecesNom = personne ? `${personne.nom} ${personne.prenom}` : null;
    }
  }

  const collecte = contributions.reduce((s, ct) => s + ct.montant, 0);

  return c.json({ cagnotte: { ...cagnotte, dossierDecesNom }, contributions, collecte });
});

cagnottesRouter.put("/:id", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req
    .json<{ titre?: string; description?: string; objectif?: number | null; statut?: string }>()
    .catch(() => ({}) as Record<string, never>);

  const STATUTS = ["Ouverte", "Clôturée"] as const;
  const db = createDb(c.env.DB);
  const existante = (await db.select().from(cagnottes).where(eq(cagnottes.id, id)).limit(1))[0];
  if (!existante) return c.json({ erreur: "Cagnotte introuvable." }, 404);

  const maj: Record<string, unknown> = { modifieLe: new Date().toISOString() };
  if (body.titre !== undefined) maj.titre = body.titre;
  if (body.description !== undefined) maj.description = body.description;
  if (body.objectif !== undefined) maj.objectif = body.objectif;
  if (body.statut !== undefined) {
    if (!STATUTS.includes(body.statut as (typeof STATUTS)[number])) return c.json({ erreur: "Statut invalide." }, 400);
    maj.statut = body.statut;
  }

  await db.update(cagnottes).set(maj).where(eq(cagnottes.id, id));

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "cagnotte.modifier",
    cible: `cagnotte:${id}`,
    details: maj,
  });

  const apres = (await db.select().from(cagnottes).where(eq(cagnottes.id, id)).limit(1))[0];
  return c.json(apres);
});

cagnottesRouter.post("/:id/contributions", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req
    .json<{ identifiant?: string; montant?: number; mode?: string }>()
    .catch(() => ({}) as Record<string, never>);

  const valeur = (body.identifiant ?? "").trim();
  if (!valeur || !body.montant || body.montant <= 0) return c.json({ erreur: "Contributeur et montant (positif) requis." }, 400);
  if (!body.mode || !MODES.includes(body.mode as (typeof MODES)[number])) return c.json({ erreur: "Mode de paiement invalide." }, 400);

  const db = createDb(c.env.DB);
  const cagnotte = (await db.select().from(cagnottes).where(eq(cagnottes.id, id)).limit(1))[0];
  if (!cagnotte) return c.json({ erreur: "Cagnotte introuvable." }, 404);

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
  await db.insert(cagnottesContributions).values({
    cagnotteId: id,
    nom,
    compteNumero,
    montant: body.montant,
    mode: body.mode as (typeof MODES)[number],
    creeLe: maintenant,
  });

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "cagnotte.contribution_ajouter",
    cible: `cagnotte:${id}`,
    details: { nom, montant: body.montant, mode: body.mode },
  });

  return c.json({ ok: true }, 201);
});

export default cagnottesRouter;
