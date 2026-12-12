import { Hono } from "hono";
import { createDb, mouvementsTresorerie } from "@asofaso/db";
import { asc } from "drizzle-orm";
import { exigerRole } from "../middleware/roles";
import { consignerAudit } from "../lib/audit";
import type { Env, Variables } from "../types";

const tresorerieRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// Matrice des droits : Dépenses et trésorerie = Administrateur et Trésorier
// (E), Comptable et Lecture seule (L) — même domaine que Paiements.
tresorerieRouter.use("*", exigerRole("Administrateur", "Tresorier", "Comptable", "LectureSeule"));
const exigerEcriture = exigerRole("Administrateur", "Tresorier");

/**
 * Le solde n'est jamais stocké : solde(année) = Σ recettes − Σ dépenses
 * cumulé depuis l'origine (voir packages/db/src/schema.ts,
 * mouvementsTresorerie). Le report d'une année n'est que le solde de
 * l'année précédente, jamais une ligne séparée.
 */
function construireResumeParAnnee(lignes: { date: string; type: "Recette" | "Depense"; montant: number }[]) {
  const parAnnee = new Map<number, { recettes: number; depenses: number }>();
  for (const l of lignes) {
    const annee = Number(l.date.slice(0, 4));
    const entree = parAnnee.get(annee) ?? { recettes: 0, depenses: 0 };
    if (l.type === "Recette") entree.recettes += l.montant;
    else entree.depenses += l.montant;
    parAnnee.set(annee, entree);
  }

  const annees = [...parAnnee.keys()].sort((a, b) => a - b);
  let cumul = 0;
  const resultats: { annee: number; report: number; recettes: number; depenses: number; soldeFin: number }[] = [];
  for (const annee of annees) {
    const { recettes, depenses } = parAnnee.get(annee)!;
    const report = cumul;
    cumul += recettes - depenses;
    resultats.push({ annee, report, recettes, depenses, soldeFin: cumul });
  }
  return resultats;
}

tresorerieRouter.get("/annees", async (c) => {
  const db = createDb(c.env.DB);
  const lignes = await db
    .select({ date: mouvementsTresorerie.date, type: mouvementsTresorerie.type, montant: mouvementsTresorerie.montant })
    .from(mouvementsTresorerie);

  return c.json({ annees: construireResumeParAnnee(lignes) });
});

tresorerieRouter.get("/:annee", async (c) => {
  const annee = Number(c.req.param("annee"));
  if (!Number.isInteger(annee)) return c.json({ erreur: "Année invalide." }, 400);

  const db = createDb(c.env.DB);
  const mouvements = await db.select().from(mouvementsTresorerie).orderBy(asc(mouvementsTresorerie.date));
  const resumes = construireResumeParAnnee(mouvements);

  // Année sans aucun mouvement (pas encore commencée, ou aucune dépense/recette
  // saisie) : le report reste celui de la dernière année connue avant elle.
  const resume = resumes.find((r) => r.annee === annee) ?? {
    annee,
    report: resumes.filter((r) => r.annee < annee).at(-1)?.soldeFin ?? 0,
    recettes: 0,
    depenses: 0,
    soldeFin: resumes.filter((r) => r.annee < annee).at(-1)?.soldeFin ?? 0,
  };

  return c.json({ resume, mouvements: mouvements.filter((m) => m.date.startsWith(String(annee))) });
});

tresorerieRouter.post("/", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req
    .json<{ date?: string; type?: string; libelle?: string; montant?: number }>()
    .catch(() => ({}) as { date?: string; type?: string; libelle?: string; montant?: number });

  if (!body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) return c.json({ erreur: "Date invalide." }, 400);
  if (body.type !== "Recette" && body.type !== "Depense") return c.json({ erreur: "Type invalide." }, 400);
  if (!body.libelle || !body.libelle.trim()) return c.json({ erreur: "Libellé requis." }, 400);
  if (typeof body.montant !== "number" || !Number.isInteger(body.montant) || body.montant <= 0) {
    return c.json({ erreur: "Montant invalide." }, 400);
  }

  const db = createDb(c.env.DB);
  const maintenant = new Date().toISOString();
  const insertion = await db
    .insert(mouvementsTresorerie)
    .values({
      date: body.date,
      type: body.type,
      libelle: body.libelle.trim(),
      montant: body.montant,
      source: null,
      creePar: utilisateur.id,
      creeLe: maintenant,
    })
    .returning({ id: mouvementsTresorerie.id });

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "tresorerie.ajouter",
    cible: `mouvement:${insertion[0]!.id}`,
    details: { date: body.date, type: body.type, libelle: body.libelle.trim(), montant: body.montant },
  });

  return c.json({ ok: true, id: insertion[0]!.id }, 201);
});

export default tresorerieRouter;
