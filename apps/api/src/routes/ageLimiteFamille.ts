import { Hono } from "hono";
import {
  comptes as comptesTable,
  createDb,
  historiqueCompte,
  parametresAssociation,
  personnes as personnesTable,
} from "@asofaso/db";
import { eq } from "drizzle-orm";
import {
  dateLimiteAgeFamille,
  joursAvantAgeLimiteFamille,
  niveauAlerteAgeFamilleDuJour,
  type NiveauAlerteAgeLimiteFamille,
} from "@asofaso/core";
import { exigerRole } from "../middleware/roles";
import { consignerAudit } from "../lib/audit";
import { notifierMembre } from "../lib/notifications";
import type { Env, Variables } from "../types";

const ageLimiteFamilleRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// Matrice des droits (section 3) : rattaché au domaine "Comptes et personnes"
// (Administrateur et Trésorier en écriture, Secrétaire/Comptable/Lecture seule en lecture).
ageLimiteFamilleRouter.use("*", exigerRole("Administrateur", "Tresorier", "Secretaire", "Comptable", "LectureSeule"));
const exigerEcriture = exigerRole("Administrateur", "Tresorier");

const ORDRE_ALERTE: NiveauAlerteAgeLimiteFamille[] = ["Aucune", "Alerte6Mois", "Alerte3Mois", "AgeAtteint"];

async function chargerAgeLimiteFamilleAns(db: ReturnType<typeof createDb>): Promise<number> {
  const param = (await db.select().from(parametresAssociation).where(eq(parametresAssociation.id, 1)).limit(1))[0];
  return param?.ageLimiteFamille ?? 65;
}

ageLimiteFamilleRouter.get("/a-traiter", async (c) => {
  const db = createDb(c.env.DB);
  const maintenant = new Date();
  const ageLimiteFamilleAns = await chargerAgeLimiteFamilleAns(db);

  const lignes = await db
    .select({
      id: personnesTable.id,
      nom: personnesTable.nom,
      prenom: personnesTable.prenom,
      role: personnesTable.role,
      lienParente: personnesTable.lienParente,
      dateNaissance: personnesTable.dateNaissance,
      compteNumero: personnesTable.compteNumero,
      derniereAlerteAgeLimiteFamille: personnesTable.derniereAlerteAgeLimiteFamille,
      nomPayeur: comptesTable.nomPayeur,
      prenomsPayeur: comptesTable.prenomsPayeur,
      formule: comptesTable.formule,
      statutCompte: comptesTable.statut,
    })
    .from(personnesTable)
    .innerJoin(comptesTable, eq(personnesTable.compteNumero, comptesTable.numero))
    .where(eq(comptesTable.formule, "Famille"));

  // Même rattrapage défensif que dependants.ts (/a-traiter) : si le cron n'est
  // pas encore passé aujourd'hui, l'âge réel peut déjà avoir franchi un seuil
  // non encore reflété en base. Ne notifie jamais ici (silencieux) : l'envoi
  // reste le rôle de verifierAgeLimiteFamille (résumé quotidien / déclenchement manuel).
  for (const l of lignes) {
    if (l.statutCompte !== "Actif" || !l.dateNaissance) continue;
    if (l.role !== "Titulaire" && l.lienParente !== "Conjoint") continue;

    const niveauVecu = niveauAlerteAgeFamilleDuJour(l.dateNaissance, maintenant, ageLimiteFamilleAns);
    const dejaNotifie = l.derniereAlerteAgeLimiteFamille as NiveauAlerteAgeLimiteFamille;
    if (ORDRE_ALERTE.indexOf(niveauVecu) <= ORDRE_ALERTE.indexOf(dejaNotifie)) continue;

    await db.update(personnesTable).set({ derniereAlerteAgeLimiteFamille: niveauVecu }).where(eq(personnesTable.id, l.id));
    l.derniereAlerteAgeLimiteFamille = niveauVecu;
  }

  const resultats = lignes
    .filter(
      (l) =>
        l.statutCompte === "Actif" &&
        (l.role === "Titulaire" || l.lienParente === "Conjoint") &&
        !!l.dateNaissance &&
        l.derniereAlerteAgeLimiteFamille !== "Aucune"
    )
    .map((l) => ({
      id: l.id,
      nom: l.nom,
      prenom: l.prenom,
      role: l.role,
      lienParente: l.lienParente,
      dateNaissance: l.dateNaissance,
      compteNumero: l.compteNumero,
      nomPayeur: l.nomPayeur,
      prenomsPayeur: l.prenomsPayeur,
      derniereAlerteAgeLimiteFamille: l.derniereAlerteAgeLimiteFamille,
      dateLimite: dateLimiteAgeFamille(l.dateNaissance!, ageLimiteFamilleAns).toISOString().slice(0, 10),
      joursAvantLimite: joursAvantAgeLimiteFamille(l.dateNaissance!, maintenant, ageLimiteFamilleAns),
    }))
    .sort((a, b) => a.joursAvantLimite - b.joursAvantLimite);

  return c.json({ resultats, ageLimiteFamilleAns });
});

ageLimiteFamilleRouter.post("/:personneId/scinder", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const personneId = Number(c.req.param("personneId"));
  const body = await c.req.json<{ nouveauNumero?: number }>().catch(() => ({}) as { nouveauNumero?: number });
  const nouveauNumero = Number(body.nouveauNumero);

  if (!Number.isInteger(nouveauNumero) || nouveauNumero < 100000 || nouveauNumero > 999999) {
    return c.json({ erreur: "Le nouveau N° adhérent doit comporter 6 chiffres." }, 400);
  }

  const db = createDb(c.env.DB);
  const personne = (await db.select().from(personnesTable).where(eq(personnesTable.id, personneId)).limit(1))[0];
  if (!personne) return c.json({ erreur: "Personne introuvable." }, 404);
  if (personne.role !== "Titulaire" && personne.lienParente !== "Conjoint") {
    return c.json({ erreur: "Seuls le titulaire ou le conjoint d'un compte Famille peuvent être scindés." }, 400);
  }

  const ancienCompte = (await db.select().from(comptesTable).where(eq(comptesTable.numero, personne.compteNumero)).limit(1))[0];
  if (!ancienCompte) return c.json({ erreur: "Compte introuvable." }, 404);
  if (ancienCompte.formule !== "Famille" || ancienCompte.statut !== "Actif") {
    return c.json({ erreur: "Seul un compte Famille actif peut être scindé." }, 400);
  }

  const dejaPris = (await db.select({ numero: comptesTable.numero }).from(comptesTable).where(eq(comptesTable.numero, nouveauNumero)).limit(1))[0];
  if (dejaPris) return c.json({ erreur: `Le N° ${nouveauNumero} est déjà utilisé par un autre compte.` }, 409);

  const maintenant = new Date().toISOString();
  const aujourdhui = maintenant.slice(0, 10);

  // 1. Nouveau compte individuel, dispensé de frais d'adhésion (ce n'est pas
  // une nouvelle adhésion — la personne cotisait déjà sur le compte famille).
  await db.insert(comptesTable).values({
    numero: nouveauNumero,
    nomPayeur: personne.nom,
    prenomsPayeur: personne.prenom,
    formule: "Individuel",
    statut: "Actif",
    debutCotisation: aujourdhui,
    fraisAdhesionDus: 0,
    consentementService: true,
    consentementAnnonces: false,
    creeLe: maintenant,
  });

  // 2. La personne devient titulaire de ce nouveau compte.
  await db
    .update(personnesTable)
    .set({ compteNumero: nouveauNumero, role: "Titulaire", lienParente: null })
    .where(eq(personnesTable.id, personneId));

  await db.insert(historiqueCompte).values({
    compteNumero: nouveauNumero,
    typeEvenement: "ChangementFormule",
    date: aujourdhui,
    description: `Création par scission du compte N° ${ancienCompte.numero} (règle de l'âge limite famille) — dispense de frais d'adhésion.`,
    creeLe: maintenant,
  });

  // 3. Le conjoint restant (titulaire ou lien "Conjoint") devient seul
  // titulaire de l'ancien compte, qui repasse en Individuel — même si des
  // enfants à charge restent attachés (aucune règle n'interdit un enfant à
  // charge sur un compte Individuel).
  const personnesRestantes = await db.select().from(personnesTable).where(eq(personnesTable.compteNumero, ancienCompte.numero));
  const autreMembreCouple = personnesRestantes.find((p) => p.role === "Titulaire" || p.lienParente === "Conjoint");
  if (autreMembreCouple) {
    await db
      .update(comptesTable)
      .set({ formule: "Individuel", nomPayeur: autreMembreCouple.nom, prenomsPayeur: autreMembreCouple.prenom })
      .where(eq(comptesTable.numero, ancienCompte.numero));
    if (autreMembreCouple.role !== "Titulaire" || autreMembreCouple.lienParente !== null) {
      await db
        .update(personnesTable)
        .set({ role: "Titulaire", lienParente: null })
        .where(eq(personnesTable.id, autreMembreCouple.id));
    }
    await db.insert(historiqueCompte).values({
      compteNumero: ancienCompte.numero,
      typeEvenement: "ChangementFormule",
      date: aujourdhui,
      description: `Passage en formule Individuel après scission (règle de l'âge limite famille) — ${personne.prenom} ${personne.nom} a reçu le N° ${nouveauNumero}.`,
      creeLe: maintenant,
    });
  }

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "compte.scinder_famille",
    cible: `compte:${ancienCompte.numero}`,
    details: { personneId, nouveauNumero },
  });

  await notifierMembre(
    db,
    c.env,
    ancienCompte.numero,
    "Changement de formule",
    `${personne.prenom} ${personne.nom} a été rattaché(e) à un nouveau compte individuel N° ${nouveauNumero}.`
  );
  await notifierMembre(
    db,
    c.env,
    nouveauNumero,
    "Nouveau compte individuel",
    `Votre nouveau N° adhérent est ${nouveauNumero}. Vous êtes dispensé(e) des frais d'adhésion ; seules les cotisations à venir restent dues.`
  );

  return c.json({ ok: true, nouveauNumero });
});

export default ageLimiteFamilleRouter;
