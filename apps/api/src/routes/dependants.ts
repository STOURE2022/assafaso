import { Hono } from "hono";
import { comptes as comptesTable, createDb, personnes as personnesTable } from "@asofaso/db";
import { eq } from "drizzle-orm";
import { dateFinSursis, joursAvantLimite, dateLimiteEligibilite } from "@asofaso/core";
import { exigerRole } from "../middleware/roles";
import { consignerAudit } from "../lib/audit";
import type { Env, Variables } from "../types";

const dependantsRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// Matrice des droits (section 3) : rattaché au domaine "Comptes et personnes"
// (Administrateur et Trésorier en écriture, Secrétaire/Comptable/Lecture seule en lecture).
dependantsRouter.use("*", exigerRole("Administrateur", "Tresorier", "Secretaire", "Comptable", "LectureSeule"));
const exigerEcriture = exigerRole("Administrateur", "Tresorier");

dependantsRouter.get("/a-traiter", async (c) => {
  const db = createDb(c.env.DB);
  const maintenant = new Date();

  const lignes = await db
    .select({
      id: personnesTable.id,
      nom: personnesTable.nom,
      prenom: personnesTable.prenom,
      dateNaissance: personnesTable.dateNaissance,
      compteNumero: personnesTable.compteNumero,
      statutEligibiliteDependant: personnesTable.statutEligibiliteDependant,
      derniereAlerteEligibilite: personnesTable.derniereAlerteEligibilite,
      sursisJusquau: personnesTable.sursisJusquau,
      sursisUtilise: personnesTable.sursisUtilise,
      nomPayeur: comptesTable.nomPayeur,
      prenomsPayeur: comptesTable.prenomsPayeur,
      lienParente: personnesTable.lienParente,
    })
    .from(personnesTable)
    .innerJoin(comptesTable, eq(personnesTable.compteNumero, comptesTable.numero))
    .where(eq(personnesTable.role, "Personne à charge"));

  const maintenantIso = maintenant.toISOString().slice(0, 10);
  const resultats = lignes
    // Seuls les enfants sont concernés (voir lib/notifications.ts) ; un conjoint ou
    // un parent à charge ne doit jamais apparaître ici même si mal catégorisé par erreur.
    // Les décisions définitives (régularisé / exclu) sortent de la file : c'est traité.
    .filter(
      (l) =>
        l.lienParente === "Enfant" &&
        l.dateNaissance &&
        l.derniereAlerteEligibilite !== "Aucune" &&
        l.statutEligibiliteDependant !== "Regularisee" &&
        l.statutEligibiliteDependant !== "Exclue"
    )
    .map((l) => ({
      ...l,
      dateLimite: dateLimiteEligibilite(l.dateNaissance!).toISOString().slice(0, 10),
      joursAvantLimite: joursAvantLimite(l.dateNaissance!, maintenant),
      sursisExpire: l.statutEligibiliteDependant === "SursisAccorde" && !!l.sursisJusquau && l.sursisJusquau < maintenantIso,
    }))
    .sort((a, b) => a.joursAvantLimite - b.joursAvantLimite);

  return c.json({ resultats });
});

async function chargerPersonne(db: ReturnType<typeof createDb>, id: number) {
  return (await db.select().from(personnesTable).where(eq(personnesTable.id, id)).limit(1))[0];
}

dependantsRouter.post("/:id/sursis", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const db = createDb(c.env.DB);

  const personne = await chargerPersonne(db, id);
  if (!personne) return c.json({ erreur: "Personne introuvable." }, 404);
  if (personne.statutEligibiliteDependant !== "NonEligible") {
    return c.json({ erreur: "Un sursis ne peut être accordé qu'à une personne devenue non éligible." }, 400);
  }
  if (personne.sursisUtilise) return c.json({ erreur: "Le sursis de 6 mois a déjà été accordé une fois pour cette personne." }, 409);

  const sursisJusquau = dateFinSursis(new Date()).toISOString().slice(0, 10);
  await db
    .update(personnesTable)
    .set({ statutEligibiliteDependant: "SursisAccorde", sursisJusquau, sursisUtilise: true })
    .where(eq(personnesTable.id, id));

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "dependant.accorder_sursis",
    cible: `personne:${id}`,
    details: { compteNumero: personne.compteNumero, sursisJusquau },
  });

  return c.json({ ok: true, sursisJusquau });
});

dependantsRouter.post("/:id/regulariser", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const db = createDb(c.env.DB);

  const personne = await chargerPersonne(db, id);
  if (!personne) return c.json({ erreur: "Personne introuvable." }, 404);
  if (!["NonEligible", "SursisAccorde"].includes(personne.statutEligibiliteDependant)) {
    return c.json({ erreur: "Cette personne n'est pas (ou plus) en attente de décision." }, 400);
  }

  await db.update(personnesTable).set({ statutEligibiliteDependant: "Regularisee" }).where(eq(personnesTable.id, id));

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "dependant.regulariser",
    cible: `personne:${id}`,
    details: { compteNumero: personne.compteNumero },
  });

  return c.json({ ok: true });
});

dependantsRouter.post("/:id/exclure", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req.json<{ motif?: string }>().catch(() => ({}) as { motif?: string });
  const db = createDb(c.env.DB);

  const personne = await chargerPersonne(db, id);
  if (!personne) return c.json({ erreur: "Personne introuvable." }, 404);
  if (!["NonEligible", "SursisAccorde"].includes(personne.statutEligibiliteDependant)) {
    return c.json({ erreur: "Cette personne n'est pas (ou plus) en attente de décision." }, 400);
  }

  await db.update(personnesTable).set({ statutEligibiliteDependant: "Exclue" }).where(eq(personnesTable.id, id));

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "dependant.exclure",
    cible: `personne:${id}`,
    details: { compteNumero: personne.compteNumero, motif: body.motif ?? null },
  });

  return c.json({ ok: true });
});

export default dependantsRouter;
