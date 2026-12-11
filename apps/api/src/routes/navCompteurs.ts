import { Hono } from "hono";
import {
  comptes as comptesTable,
  createDb,
  demandesAdhesion,
  demandesPersonnes,
  dossiersDeces,
  paiements as paiementsTable,
  personnes as personnesTable,
  relevesLignes,
} from "@asofaso/db";
import { and, eq, gte, ne } from "drizzle-orm";
import { ROLES } from "@asofaso/shared";
import { exigerRole } from "../middleware/roles";
import type { Env, Variables } from "../types";

const navCompteursRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// Lecture seule pour tout le personnel connecté : seuls des compteurs
// agrégés (jamais de contenu), la page cible applique elle-même sa propre
// matrice de droits à l'affichage.
navCompteursRouter.use("*", exigerRole(...ROLES));

navCompteursRouter.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const maintenantIso = new Date().toISOString().slice(0, 10);

  const demandesEnAttente = await db.select().from(demandesPersonnes).where(eq(demandesPersonnes.statut, "EnAttente"));

  const demandesAdhesionEnAttente = await db.select().from(demandesAdhesion).where(eq(demandesAdhesion.statut, "EnAttente"));

  const dossiersActifs = await db.select().from(dossiersDeces).where(ne(dossiersDeces.statut, "Clôturé"));

  const lignesNonRapprochees = await db.select().from(relevesLignes).where(eq(relevesLignes.statut, "NonRapprochee"));

  // Déclarations de paiement par le membre (section 5.6 bis) en attente de vérification.
  const declarationsEnAttente = await db
    .select()
    .from(paiementsTable)
    .where(and(eq(paiementsTable.origine, "declare_membre"), eq(paiementsTable.statut, "en_attente_validation")));

  // Même logique que "Décision requise" sur /eligibilite-dependants : non
  // éligible non traité, ou sursis expiré.
  const dependants = await db.select().from(personnesTable).where(eq(personnesTable.role, "Personne à charge"));
  const eligibiliteDecisionRequise = dependants.filter(
    (p) =>
      p.lienParente === "Enfant" &&
      (p.statutEligibiliteDependant === "NonEligible" ||
        (p.statutEligibiliteDependant === "SursisAccorde" && !!p.sursisJusquau && p.sursisJusquau < maintenantIso))
  ).length;

  // Même logique que "À traiter" sur /age-limite-famille : titulaire ou
  // conjoint d'un compte Famille actif avec une alerte en cours.
  const comptesFamille = await db
    .select({ numero: comptesTable.numero })
    .from(comptesTable)
    .where(and(eq(comptesTable.formule, "Famille"), eq(comptesTable.statut, "Actif")));
  const comptesFamilleActifs = new Set(comptesFamille.map((c) => c.numero));
  const personnesCouple = await db.select().from(personnesTable);
  const ageLimiteFamilleATraiter = personnesCouple.filter(
    (p) =>
      comptesFamilleActifs.has(p.compteNumero) &&
      (p.role === "Titulaire" || p.lienParente === "Conjoint") &&
      p.derniereAlerteAgeLimiteFamille !== "Aucune"
  ).length;

  // Niveau de relance courant (rafraîchi par le résumé quotidien) : estimation
  // volontairement simple pour un badge de navigation, pas un remplacement du
  // filtre précis (délai minimum depuis la dernière relance) de l'écran Relances.
  const comptesActifsEnRetard = await db
    .select()
    .from(comptesTable)
    .where(and(eq(comptesTable.statut, "Actif"), gte(comptesTable.dernierNiveauNotifie, 1)));

  return c.json({
    demandes_personnes: demandesEnAttente.length,
    dossiers_deces: dossiersActifs.length,
    releves_bancaires: lignesNonRapprochees.length,
    eligibilite_dependants: eligibiliteDecisionRequise,
    age_limite_famille: ageLimiteFamilleATraiter,
    relances: comptesActifsEnRetard.length,
    paiements: declarationsEnAttente.length,
    site_demandes_adhesion: demandesAdhesionEnAttente.length,
  });
});

export default navCompteursRouter;
