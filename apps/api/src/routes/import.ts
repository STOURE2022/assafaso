import { Hono } from "hono";
import {
  createDb,
  comptes as comptesTable,
  journalAudit,
  paiements as paiementsTable,
  parametresAssociation,
  personnes as personnesTable,
} from "@asofaso/db";
import { eq, isNotNull, like } from "drizzle-orm";
import { exigerRole } from "../middleware/roles";
import { calculerIndicateurs, encaissementsAnnee } from "../lib/indicateurs";
import type { Env, Variables } from "../types";
import type { Compte, Paiement, ParametresTarifs } from "@asofaso/core";

const importRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

importRouter.use("*", exigerRole("Administrateur", "Tresorier"));

const REFERENCE_SECTION_8 = {
  dateReference: "2026-12-04",
  moisRef: "2026-11-01",
  comptesActifs: 75,
  aJour: 50,
  enRetard: 25,
  niveau1: 13,
  niveau2: 10,
  niveau3: 0,
  niveau4: 2,
  resteRecouvrable: 77000,
  encaissementsCotisation2026: 738000,
  encaissementsAdhesion2026: 140000,
  personnesDecedees: 3,
  plusGrosRetards: [
    { numero: 112498, moisRetard: 11, montant: 11000 },
    { numero: 118094, moisRetard: 8, montant: 8000 },
  ],
  comptesClosAvecSolde: [{ numero: 117619, solde: 12000 }],
  tropPercus: [
    { numero: 112497, montant: 4000 },
    { numero: 119503, montant: 3000 },
  ],
};

importRouter.get("/rapport", async (c) => {
  const db = createDb(c.env.DB);

  const lignesComptes = await db.select().from(comptesTable);
  const lignesPaiements = await db.select().from(paiementsTable);
  const param = (await db.select().from(parametresAssociation).where(eq(parametresAssociation.id, 1)).limit(1))[0];

  const comptes: Compte[] = lignesComptes.map((c) => ({
    numero: c.numero,
    formule: c.formule,
    statut: c.statut,
    debutCotisation: c.debutCotisation,
    finCotisation: c.finCotisation,
    fraisAdhesionDus: c.fraisAdhesionDus,
  }));
  const paiements: Paiement[] = lignesPaiements.map((p) => ({
    compteNumero: p.compteNumero,
    type: p.type as "Cotisation" | "Adhesion" | "Autre",
    moisConcerne: p.moisConcerne,
    montant: p.montant,
    statut: p.statut,
  }));

  const params: ParametresTarifs = param
    ? {
        tarifFamille: param.tarifFamille,
        tarifIndividuel: param.tarifIndividuel,
        debutSuivi: param.debutSuivi,
        seuils: {
          niveau1: param.seuilNiveau1,
          niveau2: param.seuilNiveau2,
          niveau3: param.seuilNiveau3,
          niveau4: param.seuilNiveau4,
        },
      }
    : { tarifFamille: 1000, tarifIndividuel: 1000, debutSuivi: "2024-01-01", seuils: { niveau1: 1, niveau2: 2, niveau3: 4, niveau4: 6 } };

  const dateReference = new Date(`${REFERENCE_SECTION_8.dateReference}T00:00:00Z`);
  const jourLimite = param?.jourLimite ?? 10;

  const indicateurs = calculerIndicateurs(comptes, paiements, params, dateReference, jourLimite);
  const encaissements2026 = encaissementsAnnee(paiements, 2026);

  const lignesPersonnes = await db.select().from(personnesTable);
  const personnesDecedees = (await db.select().from(personnesTable).where(isNotNull(personnesTable.dateDeces))).length;
  const comptesActifsSet = new Set(comptes.filter((c) => c.statut === "Actif").map((c) => c.numero));
  const personnesActives = lignesPersonnes.filter((p) => !p.dateDeces && comptesActifsSet.has(p.compteNumero)).length;

  const anomaliesLignes = await db
    .select({ id: journalAudit.id, cible: journalAudit.cible, details: journalAudit.details, date: journalAudit.date })
    .from(journalAudit)
    .where(like(journalAudit.action, "import.%"));

  const anomalies = anomaliesLignes.map((l) => {
    try {
      const d = JSON.parse(l.details ?? "{}");
      return { id: l.id, cible: l.cible, date: l.date, type: d.type ?? null, message: d.message ?? null };
    } catch {
      return { id: l.id, cible: l.cible, date: l.date, type: null, message: null };
    }
  });

  return c.json({
    comptes: {
      total: comptes.length,
      personnes: lignesPersonnes.length,
      paiements: paiements.length,
    },
    indicateurs,
    encaissements2026,
    personnes: { actives: personnesActives, decedees: personnesDecedees },
    reference: REFERENCE_SECTION_8,
    anomalies,
  });
});

export default importRouter;
