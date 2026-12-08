import { Hono } from "hono";
import { comptes as comptesTable, createDb, paiements as paiementsTable, personnes as personnesTable } from "@asofaso/db";
import { desc, eq } from "drizzle-orm";
import type { Compte, Paiement } from "@asofaso/core";
import { exigerRole } from "../middleware/roles";
import { chargerParametresTarifs } from "../lib/parametresTarifs";
import { calculerDetailCompte } from "../lib/detailCompte";
import { consignerAudit } from "../lib/audit";
import { genererMotDePasseTemporaire, hacherMotDePasse } from "../lib/crypto";
import type { Env, Variables } from "../types";

const comptesRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// Matrice des droits (section 3) : Comptes et personnes = L pour tous les rôles du
// personnel, E pour Administrateur et Trésorier (imposé route par route ci-dessous).
comptesRouter.use("*", exigerRole("Administrateur", "Tresorier", "Secretaire", "Comptable", "LectureSeule"));

const DATE_REFERENCE = () => new Date();

function versCompte(c: typeof comptesTable.$inferSelect): Compte {
  return {
    numero: c.numero,
    formule: c.formule,
    statut: c.statut,
    debutCotisation: c.debutCotisation,
    finCotisation: c.finCotisation,
    fraisAdhesionDus: c.fraisAdhesionDus,
  };
}

function versPaiement(p: typeof paiementsTable.$inferSelect): Paiement {
  return { compteNumero: p.compteNumero, type: p.type as Paiement["type"], moisConcerne: p.moisConcerne, montant: p.montant, statut: p.statut };
}

/** Comptable : lecture sans contacts (téléphone, e-mail, remarque). */
function masquerContacts(compte: Record<string, unknown>, peutVoirContacts: boolean) {
  if (peutVoirContacts) return compte;
  const { telephone, email, remarque, ...reste } = compte;
  return { ...reste, telephone: null, email: null, remarque: null };
}

comptesRouter.get("/", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const peutVoirContacts = utilisateur.role !== "Comptable";

  const recherche = (c.req.query("recherche") ?? "").trim().toLowerCase();
  const statutFiltre = c.req.query("statut") ?? "tous";
  const formuleFiltre = c.req.query("formule") ?? "tous";
  const niveauFiltre = c.req.query("niveau") ?? "tous";
  const page = Math.max(1, Number(c.req.query("page") ?? "1"));
  const taille = Math.min(100, Math.max(1, Number(c.req.query("taille") ?? "25")));

  const db = createDb(c.env.DB);
  const lignesComptes = await db.select().from(comptesTable);
  const lignesPaiements = await db.select().from(paiementsTable);
  const { params, jourLimite } = await chargerParametresTarifs(c.env.DB);

  const paiementsParCompte = new Map<number, Paiement[]>();
  for (const p of lignesPaiements) {
    const liste = paiementsParCompte.get(p.compteNumero) ?? [];
    liste.push(versPaiement(p));
    paiementsParCompte.set(p.compteNumero, liste);
  }

  let resultats = lignesComptes.map((ligne) => {
    const compte = versCompte(ligne);
    const detail = calculerDetailCompte(compte, paiementsParCompte.get(compte.numero) ?? [], params, DATE_REFERENCE(), jourLimite);
    return { ligne, compte, detail };
  });

  if (recherche) {
    resultats = resultats.filter(
      (r) =>
        String(r.compte.numero).includes(recherche) ||
        r.ligne.nomPayeur.toLowerCase().includes(recherche) ||
        r.ligne.prenomsPayeur.toLowerCase().includes(recherche)
    );
  }
  if (statutFiltre === "actif") resultats = resultats.filter((r) => r.compte.statut === "Actif");
  if (statutFiltre === "clos") resultats = resultats.filter((r) => r.compte.statut !== "Actif");
  if (formuleFiltre !== "tous") resultats = resultats.filter((r) => r.compte.formule === formuleFiltre);
  if (niveauFiltre !== "tous") resultats = resultats.filter((r) => String(r.detail.niveau) === niveauFiltre);

  const total = resultats.length;
  const page_resultats = resultats.slice((page - 1) * taille, page * taille).map((r) =>
    masquerContacts(
      {
        numero: r.compte.numero,
        nomPayeur: r.ligne.nomPayeur,
        prenomsPayeur: r.ligne.prenomsPayeur,
        formule: r.compte.formule,
        statut: r.compte.statut,
        telephone: r.ligne.telephone,
        email: r.ligne.email,
        remarque: r.ligne.remarque,
        accesActif: r.ligne.motDePasseHache !== null,
        statutPaiement: r.detail.statut,
        statutLabel: r.detail.statutLabel,
        niveau: r.detail.niveau,
        moisRetard: r.detail.moisRetard,
        resteTotal: r.detail.resteTotal,
      },
      peutVoirContacts
    )
  );

  return c.json({ page, taille, total, resultats: page_resultats });
});

comptesRouter.get("/:numero", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const peutVoirContacts = utilisateur.role !== "Comptable";
  const numero = Number(c.req.param("numero"));

  const db = createDb(c.env.DB);
  const ligne = (await db.select().from(comptesTable).where(eq(comptesTable.numero, numero)).limit(1))[0];
  if (!ligne) return c.json({ erreur: "Compte introuvable." }, 404);

  const lignesPersonnes = await db.select().from(personnesTable).where(eq(personnesTable.compteNumero, numero));
  const lignesPaiements = await db
    .select()
    .from(paiementsTable)
    .where(eq(paiementsTable.compteNumero, numero))
    .orderBy(desc(paiementsTable.moisConcerne));

  const { params, jourLimite } = await chargerParametresTarifs(c.env.DB);
  const compte = versCompte(ligne);
  const paiements = lignesPaiements.map(versPaiement);
  const detail = calculerDetailCompte(compte, paiements, params, DATE_REFERENCE(), jourLimite);

  const maintenant = new Date();
  const age = (dateNaissance: string | null) => {
    if (!dateNaissance) return null;
    const n = new Date(dateNaissance);
    let a = maintenant.getFullYear() - n.getFullYear();
    if (maintenant.getMonth() < n.getMonth() || (maintenant.getMonth() === n.getMonth() && maintenant.getDate() < n.getDate())) a--;
    return a;
  };

  return c.json(
    masquerContacts(
      {
        numero: ligne.numero,
        nomPayeur: ligne.nomPayeur,
        prenomsPayeur: ligne.prenomsPayeur,
        formule: ligne.formule,
        statut: ligne.statut,
        debutCotisation: ligne.debutCotisation,
        finCotisation: ligne.finCotisation,
        fraisAdhesionDus: ligne.fraisAdhesionDus,
        telephone: ligne.telephone,
        email: ligne.email,
        canalPrefere: ligne.canalPrefere,
        consentementService: ligne.consentementService,
        consentementAnnonces: ligne.consentementAnnonces,
        remarque: ligne.remarque,
        detail,
        personnes: lignesPersonnes.map((p) => ({
          id: p.id,
          role: p.role,
          sexe: p.sexe,
          nom: p.nom,
          prenom: p.prenom,
          pays: p.pays,
          dateNaissance: p.dateNaissance,
          age: age(p.dateNaissance),
          dateDeces: p.dateDeces,
          obsequesRapatriement: p.obsequesRapatriement,
          lienParente: p.lienParente,
          statutEligibiliteDependant: p.statutEligibiliteDependant,
        })),
        paiements: lignesPaiements.map((p) => ({
          id: p.id,
          type: p.type,
          moisConcerne: p.moisConcerne,
          montant: p.montant,
          mode: p.mode,
          statut: p.statut,
          origine: p.origine,
        })),
      },
      peutVoirContacts
    )
  );
});

const CHAMPS_MODIFIABLES = [
  "nomPayeur",
  "prenomsPayeur",
  "formule",
  "debutCotisation",
  "fraisAdhesionDus",
  "telephone",
  "email",
  "canalPrefere",
  "consentementService",
  "consentementAnnonces",
  "remarque",
] as const;

comptesRouter.post("/", exigerRole("Administrateur", "Tresorier"), async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>);

  const numero = Number(body.numero);
  if (!Number.isInteger(numero) || numero < 100000 || numero > 999999) {
    return c.json({ erreur: "Le N° adhérent doit comporter 6 chiffres." }, 400);
  }
  if (!body.nomPayeur || !body.prenomsPayeur || !body.formule || !body.debutCotisation) {
    return c.json({ erreur: "Nom, prénoms, formule et début de cotisation sont requis." }, 400);
  }

  const db = createDb(c.env.DB);
  const existant = (await db.select().from(comptesTable).where(eq(comptesTable.numero, numero)).limit(1))[0];
  if (existant) return c.json({ erreur: `Le N° ${numero} existe déjà.` }, 409);

  const maintenant = new Date().toISOString();
  await db.insert(comptesTable).values({
    numero,
    nomPayeur: String(body.nomPayeur),
    prenomsPayeur: String(body.prenomsPayeur),
    formule: body.formule as "Famille" | "Individuel",
    statut: "Actif",
    debutCotisation: String(body.debutCotisation),
    fraisAdhesionDus: typeof body.fraisAdhesionDus === "number" ? body.fraisAdhesionDus : 12000,
    telephone: (body.telephone as string) ?? null,
    email: (body.email as string) ?? null,
    canalPrefere: (body.canalPrefere as "WhatsApp" | "E-mail" | "SMS" | "Telephone") ?? null,
    consentementService: true,
    consentementAnnonces: false,
    remarque: (body.remarque as string) ?? null,
    creeLe: maintenant,
  });

  await consignerAudit(c.env.DB, { utilisateurId: utilisateur.id, action: "compte.creer", cible: `compte:${numero}` });

  return c.json({ ok: true, numero }, 201);
});

comptesRouter.put("/:numero", exigerRole("Administrateur", "Tresorier"), async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const numero = Number(c.req.param("numero"));
  const body = await c.req.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>);

  const db = createDb(c.env.DB);
  const existant = (await db.select().from(comptesTable).where(eq(comptesTable.numero, numero)).limit(1))[0];
  if (!existant) return c.json({ erreur: "Compte introuvable." }, 404);

  const maj: Record<string, unknown> = {};
  for (const champ of CHAMPS_MODIFIABLES) {
    if (champ in body) maj[champ] = body[champ];
  }
  if (Object.keys(maj).length === 0) return c.json({ erreur: "Aucun champ à modifier." }, 400);

  await db.update(comptesTable).set(maj).where(eq(comptesTable.numero, numero));
  await consignerAudit(c.env.DB, { utilisateurId: utilisateur.id, action: "compte.modifier", cible: `compte:${numero}`, details: maj });

  return c.json({ ok: true });
});

comptesRouter.post("/:numero/cloturer", exigerRole("Administrateur", "Tresorier"), async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const numero = Number(c.req.param("numero"));
  const body = await c.req.json<{ statut?: string; finCotisation?: string }>().catch(() => ({}) as { statut?: string; finCotisation?: string });

  if (!["Abandon", "Décédé", "Exclu"].includes(body.statut ?? "")) {
    return c.json({ erreur: "Motif de clôture invalide." }, 400);
  }

  const db = createDb(c.env.DB);
  const existant = (await db.select().from(comptesTable).where(eq(comptesTable.numero, numero)).limit(1))[0];
  if (!existant) return c.json({ erreur: "Compte introuvable." }, 404);

  await db
    .update(comptesTable)
    .set({ statut: body.statut as "Abandon" | "Décédé" | "Exclu", finCotisation: body.finCotisation ?? null })
    .where(eq(comptesTable.numero, numero));

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "compte.cloturer",
    cible: `compte:${numero}`,
    details: { statut: body.statut, finCotisation: body.finCotisation },
  });

  return c.json({ ok: true });
});

comptesRouter.post("/:numero/reactiver", exigerRole("Administrateur", "Tresorier"), async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const numero = Number(c.req.param("numero"));

  const db = createDb(c.env.DB);
  const existant = (await db.select().from(comptesTable).where(eq(comptesTable.numero, numero)).limit(1))[0];
  if (!existant) return c.json({ erreur: "Compte introuvable." }, 404);

  await db.update(comptesTable).set({ statut: "Actif", finCotisation: null }).where(eq(comptesTable.numero, numero));
  await consignerAudit(c.env.DB, { utilisateurId: utilisateur.id, action: "compte.reactiver", cible: `compte:${numero}` });

  return c.json({ ok: true });
});

/**
 * Espace adhérent (section 5.6 bis révisée) : active ou réinitialise l'accès
 * d'un compte en générant un mot de passe temporaire, renvoyé une seule fois
 * dans la réponse pour être communiqué de vive voix ou par SMS/WhatsApp —
 * jamais stocké ni journalisé en clair. Déverrouille aussi le compte si une
 * série d'échecs l'avait temporairement bloqué.
 */
comptesRouter.post("/:numero/reinitialiser-mot-de-passe", exigerRole("Administrateur", "Tresorier"), async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const numero = Number(c.req.param("numero"));

  const db = createDb(c.env.DB);
  const existant = (await db.select().from(comptesTable).where(eq(comptesTable.numero, numero)).limit(1))[0];
  if (!existant) return c.json({ erreur: "Compte introuvable." }, 404);

  const motDePasseTemporaire = genererMotDePasseTemporaire();
  const motDePasseHache = await hacherMotDePasse(motDePasseTemporaire);
  await db
    .update(comptesTable)
    .set({ motDePasseHache, tentativesConnexionMembre: 0, verrouMembreJusqua: null })
    .where(eq(comptesTable.numero, numero));

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "compte.reinitialiser_mot_de_passe",
    cible: `compte:${numero}`,
  });

  return c.json({ ok: true, motDePasseTemporaire });
});

const LIENS_PARENTE = ["Enfant", "Conjoint", "Parent", "Autre"] as const;

/**
 * Distingue un enfant d'un conjoint ou d'un parent à charge (voir
 * lib/notifications.ts, verifierEligibiliteDependants) : seul un enfant est
 * concerné par la règle d'éligibilité à 21 ans.
 */
comptesRouter.put("/personnes/:id/lien-parente", exigerRole("Administrateur", "Tresorier"), async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req.json<{ lienParente?: string }>().catch(() => ({}) as { lienParente?: string });

  if (!body.lienParente || !LIENS_PARENTE.includes(body.lienParente as (typeof LIENS_PARENTE)[number])) {
    return c.json({ erreur: "Lien de parenté invalide." }, 400);
  }

  const db = createDb(c.env.DB);
  const personne = (await db.select().from(personnesTable).where(eq(personnesTable.id, id)).limit(1))[0];
  if (!personne) return c.json({ erreur: "Personne introuvable." }, 404);
  if (personne.role !== "Personne à charge") {
    return c.json({ erreur: "Le lien de parenté ne concerne que les personnes à charge." }, 400);
  }

  await db
    .update(personnesTable)
    .set({ lienParente: body.lienParente as (typeof LIENS_PARENTE)[number] })
    .where(eq(personnesTable.id, id));

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "personne.definir_lien_parente",
    cible: `personne:${id}`,
    details: { lienParente: body.lienParente },
  });

  return c.json({ ok: true });
});

export default comptesRouter;
