import { Hono } from "hono";
import { createDb, parametresAssociation, tarifsHistorique } from "@asofaso/db";
import { eq } from "drizzle-orm";
import { exigerRole } from "../middleware/roles";
import { consignerAudit } from "../lib/audit";
import type { Env, Variables } from "../types";

const parametres = new Hono<{ Bindings: Env; Variables: Variables }>();

// Matrice des droits (section 3) : Paramètres = Administrateur seul, aucun autre rôle.
parametres.use("*", exigerRole("Administrateur"));

parametres.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const ligne = (await db.select().from(parametresAssociation).where(eq(parametresAssociation.id, 1)).limit(1))[0];
  if (!ligne) return c.json({ erreur: "Paramètres non initialisés — lancez le seed local." }, 404);
  return c.json(ligne);
});

const CHAMPS_MODIFIABLES = [
  "nomAssociation",
  "iban",
  "bic",
  "titulaireCompte",
  "numeroWero",
  "tarifFamille",
  "tarifIndividuel",
  "ageStandardMin",
  "fraisAdhesionStandard",
  "fraisAdhesionSenior",
  "ageSeniorMin",
  "ageSeniorMax",
  "jourLimite",
  "debutSuivi",
  "ageLimiteFamille",
  "delaiMinRelanceJours",
  "seuilNiveau1",
  "seuilNiveau2",
  "seuilNiveau3",
  "seuilNiveau4",
  "modeleRelanceNiveau1",
  "modeleRelanceNiveau2",
  "modeleRelanceNiveau3",
  "modeleRelanceNiveau4",
  "envoiAutomatique",
  "signatureTresorier",
  "validationAutoReleveActive",
  "seuilValidationAutoReleve",
  "plafondDeclarationsParJour",
  "delaiAlerteDeclarationJours",
  "recusAnnuelsActif",
  "recusAnnuelsMois",
  "recusAnnuelsJour",
  "connexionTotpActif",
] as const;

parametres.put("/", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>);

  const db = createDb(c.env.DB);
  const avant = (await db.select().from(parametresAssociation).where(eq(parametresAssociation.id, 1)).limit(1))[0];
  if (!avant) return c.json({ erreur: "Paramètres non initialisés — lancez le seed local." }, 404);

  const maj: Record<string, unknown> = {};
  for (const champ of CHAMPS_MODIFIABLES) {
    if (champ in body) maj[champ] = body[champ];
  }
  maj.modifieLe = new Date().toISOString();
  maj.modifiePar = utilisateur.id;

  await db.update(parametresAssociation).set(maj).where(eq(parametresAssociation.id, 1));

  const tarifFamilleChange = "tarifFamille" in maj && maj.tarifFamille !== avant.tarifFamille;
  const tarifIndividuelChange = "tarifIndividuel" in maj && maj.tarifIndividuel !== avant.tarifIndividuel;
  if (tarifFamilleChange || tarifIndividuelChange) {
    const maintenant = new Date();
    await db.insert(tarifsHistorique).values({
      periodeDebut: maintenant.toISOString().slice(0, 10),
      tarifFamille: (maj.tarifFamille as number | undefined) ?? avant.tarifFamille,
      tarifIndividuel: (maj.tarifIndividuel as number | undefined) ?? avant.tarifIndividuel,
      modifiePar: utilisateur.id,
      creeLe: maintenant.toISOString(),
    });
  }

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "parametres.modifier",
    details: maj,
  });

  const apres = (await db.select().from(parametresAssociation).where(eq(parametresAssociation.id, 1)).limit(1))[0];
  return c.json(apres);
});

export default parametres;
