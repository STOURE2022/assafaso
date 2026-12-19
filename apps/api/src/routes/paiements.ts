import { Hono } from "hono";
import { comptes as comptesTable, createDb, paiements as paiementsTable, remisesBanque } from "@asofaso/db";
import { and, desc, eq, isNull, max } from "drizzle-orm";
import { moisAPayer } from "@asofaso/core";
import { exigerRole } from "../middleware/roles";
import { chargerParametresTarifs } from "../lib/parametresTarifs";
import { consignerAudit } from "../lib/audit";
import { assurerRecuPourPaiement } from "../lib/recus";
import { notifierMembre, notifierRole, recalculerNiveauRelance } from "../lib/notifications";
import type { Env, Variables } from "../types";

const paiementsRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// Matrice des droits : Paiements/espèces/remises = Administrateur et Trésorier (E),
// Comptable et Lecture seule (L). Le Secrétaire n'a aucun accès à ce domaine.
paiementsRouter.use("*", exigerRole("Administrateur", "Tresorier", "Comptable", "LectureSeule"));

function tarifPour(formule: "Famille" | "Individuel", params: { tarifFamille: number; tarifIndividuel: number }) {
  return formule === "Famille" ? params.tarifFamille : params.tarifIndividuel;
}

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

paiementsRouter.get("/", async (c) => {
  const compteNumero = c.req.query("compte");
  const mois = c.req.query("mois");
  const mode = c.req.query("mode");
  const statut = c.req.query("statut");
  const page = Math.max(1, Number(c.req.query("page") ?? "1"));
  const taille = Math.min(100, Math.max(1, Number(c.req.query("taille") ?? "25")));

  const db = createDb(c.env.DB);
  let lignes = await db
    .select({
      id: paiementsTable.id,
      compteNumero: paiementsTable.compteNumero,
      nomPayeur: comptesTable.nomPayeur,
      prenomsPayeur: comptesTable.prenomsPayeur,
      datePaiement: paiementsTable.datePaiement,
      type: paiementsTable.type,
      moisConcerne: paiementsTable.moisConcerne,
      montant: paiementsTable.montant,
      mode: paiementsTable.mode,
      statut: paiementsTable.statut,
      origine: paiementsTable.origine,
      note: paiementsTable.note,
      motifAnnulation: paiementsTable.motifAnnulation,
      typeAnnulation: paiementsTable.typeAnnulation,
      dateRemboursement: paiementsTable.dateRemboursement,
      remiseId: paiementsTable.remiseId,
      creeLe: paiementsTable.creeLe,
    })
    .from(paiementsTable)
    .innerJoin(comptesTable, eq(paiementsTable.compteNumero, comptesTable.numero))
    .orderBy(desc(paiementsTable.creeLe));

  if (compteNumero) lignes = lignes.filter((l) => String(l.compteNumero) === compteNumero || l.nomPayeur.toLowerCase().includes(compteNumero.toLowerCase()));
  if (mois) lignes = lignes.filter((l) => l.moisConcerne?.startsWith(mois));
  if (mode) lignes = lignes.filter((l) => l.mode === mode);
  if (statut) lignes = lignes.filter((l) => l.statut === statut);

  const total = lignes.length;
  const page_resultats = lignes.slice((page - 1) * taille, page * taille);

  return c.json({ page, taille, total, resultats: page_resultats });
});

paiementsRouter.get("/prochain-mois/:numero", exigerRole("Administrateur", "Tresorier"), async (c) => {
  const numero = Number(c.req.param("numero"));
  const db = createDb(c.env.DB);

  const compte = (await db.select().from(comptesTable).where(eq(comptesTable.numero, numero)).limit(1))[0];
  if (!compte) return c.json({ erreur: "Compte introuvable." }, 404);

  const dernier = (
    await db
      .select({ maxMois: max(paiementsTable.moisConcerne) })
      .from(paiementsTable)
      .where(and(eq(paiementsTable.compteNumero, numero), eq(paiementsTable.type, "Cotisation"), eq(paiementsTable.statut, "valide")))
  )[0];

  const { params } = await chargerParametresTarifs(c.env.DB);
  const moisDepart = dernier?.maxMois ? moisAPayer(dernier.maxMois, 2)[1]! : compte.debutCotisation;

  return c.json({ moisDepart, tarif: tarifPour(compte.formule, params) });
});

paiementsRouter.post("/", exigerRole("Administrateur", "Tresorier"), async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req
    .json<{
      compteNumero?: number;
      type?: "Cotisation" | "Adhesion" | "Autre";
      moisDepart?: string;
      nbMois?: number;
      montantParMois?: number;
      mode?: string;
      note?: string;
    }>()
    .catch(() => ({}) as Record<string, never>);

  const db = createDb(c.env.DB);
  const compte = (await db.select().from(comptesTable).where(eq(comptesTable.numero, body.compteNumero ?? -1)).limit(1))[0];
  if (!compte) return c.json({ erreur: "Compte introuvable." }, 404);

  const MODES = ["Especes", "Virement", "Wero", "Cheque", "Carte", "Autre"] as const;
  if (!body.mode || !MODES.includes(body.mode as (typeof MODES)[number])) return c.json({ erreur: "Mode de paiement invalide." }, 400);

  const { params } = await chargerParametresTarifs(c.env.DB);
  const maintenant = new Date().toISOString();
  const lignes: Array<typeof paiementsTable.$inferInsert> = [];

  if (body.type === "Adhesion" || body.type === "Autre") {
    const montant = body.montantParMois ?? (body.type === "Adhesion" ? compte.fraisAdhesionDus : 0);
    if (!montant) return c.json({ erreur: "Montant requis." }, 400);
    lignes.push({
      compteNumero: compte.numero,
      datePaiement: maintenant.slice(0, 10),
      type: body.type,
      moisConcerne: body.moisDepart ?? null,
      montant,
      mode: body.mode as (typeof MODES)[number],
      note: body.note ?? null,
      origine: "saisie",
      statut: "valide",
      saisiPar: utilisateur.id,
      validePar: utilisateur.id,
      creeLe: maintenant,
    });
  } else {
    const nbMois = Math.min(24, Math.max(1, body.nbMois ?? 1));
    const moisDepart = body.moisDepart ?? compte.debutCotisation;
    const montantParMois = body.montantParMois ?? tarifPour(compte.formule, params);
    for (const mois of moisAPayer(moisDepart, nbMois)) {
      lignes.push({
        compteNumero: compte.numero,
        datePaiement: maintenant.slice(0, 10),
        type: "Cotisation",
        moisConcerne: mois,
        montant: montantParMois,
        mode: body.mode as (typeof MODES)[number],
        note: body.note ?? null,
        origine: "saisie",
        statut: "valide",
        saisiPar: utilisateur.id,
        validePar: utilisateur.id,
        creeLe: maintenant,
      });
    }
  }

  for (const ligne of lignes) {
    const insertion = await db.insert(paiementsTable).values(ligne).returning({ id: paiementsTable.id });
    // Un reçu est généré immédiatement pour chaque paiement validé (section 5.4/6).
    await assurerRecuPourPaiement(c.env, db, insertion[0]!.id, utilisateur.id);
  }

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "paiement.saisir",
    cible: `compte:${compte.numero}`,
    details: { type: body.type, nbLignes: lignes.length, mode: body.mode },
  });

  const montantTotal = lignes.reduce((s, l) => s + l.montant, 0);
  await notifierRole(db, c.env, "paiement_recu", {
    titre: "Paiement reçu",
    message: `${euros(montantTotal)} (${body.type}) enregistré pour le compte N° ${compte.numero} — ${compte.nomPayeur} ${compte.prenomsPayeur}.`,
    lien: `/comptes/${compte.numero}`,
  });

  return c.json({ ok: true, nbLignes: lignes.length }, 201);
});

const TYPES_ANNULATION = ["ErreurSaisie", "Rembourse"] as const;

paiementsRouter.post("/:id/annuler", exigerRole("Administrateur", "Tresorier"), async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req
    .json<{ motif?: string; typeAnnulation?: string; dateRemboursement?: string }>()
    .catch(() => ({}) as { motif?: string; typeAnnulation?: string; dateRemboursement?: string });

  if (!body.motif || body.motif.trim().length === 0) return c.json({ erreur: "Le motif d'annulation est obligatoire." }, 400);
  if (!body.typeAnnulation || !TYPES_ANNULATION.includes(body.typeAnnulation as (typeof TYPES_ANNULATION)[number])) {
    return c.json({ erreur: "Précisez si l'argent n'a jamais été reçu ou s'il a été remboursé à l'adhérent." }, 400);
  }
  const typeAnnulation = body.typeAnnulation as (typeof TYPES_ANNULATION)[number];
  const dateRemboursement = typeAnnulation === "Rembourse" ? (body.dateRemboursement?.trim() || new Date().toISOString().slice(0, 10)) : null;

  const db = createDb(c.env.DB);
  const paiement = (await db.select().from(paiementsTable).where(eq(paiementsTable.id, id)).limit(1))[0];
  if (!paiement) return c.json({ erreur: "Paiement introuvable." }, 404);
  if (paiement.statut === "annule") return c.json({ erreur: "Ce paiement est déjà annulé." }, 409);

  await db
    .update(paiementsTable)
    .set({ statut: "annule", motifAnnulation: body.motif, typeAnnulation, dateRemboursement })
    .where(eq(paiementsTable.id, id));

  // Le reçu d'origine n'est jamais supprimé ni modifié : un avoir distinct est
  // émis à la place, s'il existait déjà un reçu pour ce paiement (section 5.4/6).
  await assurerRecuPourPaiement(c.env, db, id, utilisateur.id);

  // Le solde (Dû/Payé/Reste) se recalcule tout seul puisqu'il ne compte que les
  // paiements "valide" — mais `dernierNiveauNotifie` (compteur de relances de la
  // nav, détection de changement de niveau) reste figé jusqu'au résumé quotidien
  // si on ne le resynchronise pas ici, immédiatement après l'annulation.
  await recalculerNiveauRelance(db, c.env.DB, paiement.compteNumero);

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "paiement.annuler",
    cible: `paiement:${id}`,
    details: { motif: body.motif, typeAnnulation, dateRemboursement, compteNumero: paiement.compteNumero, montant: paiement.montant },
  });

  const precisionAnnulation = typeAnnulation === "Rembourse" ? " Ce montant vous a été remboursé." : "";
  await notifierMembre(
    db,
    c.env,
    paiement.compteNumero,
    "Paiement annulé",
    `Votre paiement de ${euros(paiement.montant)}${paiement.moisConcerne ? ` pour ${paiement.moisConcerne.slice(0, 7)}` : ""} a été annulé : ${body.motif}.${precisionAnnulation}`
  );

  return c.json({ ok: true });
});

// Validation/refus d'une déclaration de paiement par le membre (section 5.6
// bis) : jamais le déclarant lui-même (un adhérent n'a pas de session
// "utilisateur" — exigerRole plus haut l'exclut déjà de toute façon).
paiementsRouter.post("/:id/valider", exigerRole("Administrateur", "Tresorier"), async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));

  const db = createDb(c.env.DB);
  const paiement = (await db.select().from(paiementsTable).where(eq(paiementsTable.id, id)).limit(1))[0];
  if (!paiement) return c.json({ erreur: "Paiement introuvable." }, 404);
  if (paiement.origine !== "declare_membre" || paiement.statut !== "en_attente_validation") {
    return c.json({ erreur: "Ce paiement n'est pas (ou plus) une déclaration en attente." }, 409);
  }

  await db.update(paiementsTable).set({ statut: "valide", validePar: utilisateur.id }).where(eq(paiementsTable.id, id));
  await assurerRecuPourPaiement(c.env, db, id, utilisateur.id);
  await recalculerNiveauRelance(db, c.env.DB, paiement.compteNumero);

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "paiement.valider_declaration",
    cible: `paiement:${id}`,
    details: { compteNumero: paiement.compteNumero, montant: paiement.montant, moisConcerne: paiement.moisConcerne },
  });

  await notifierMembre(
    db,
    c.env,
    paiement.compteNumero,
    "Paiement validé",
    `Votre déclaration de ${euros(paiement.montant)} pour ${paiement.moisConcerne?.slice(0, 7) ?? "—"} a été validée. Le reçu est disponible dans votre historique.`
  );

  return c.json({ ok: true });
});

paiementsRouter.post("/:id/refuser", exigerRole("Administrateur", "Tresorier"), async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req.json<{ motif?: string }>().catch(() => ({}) as { motif?: string });

  if (!body.motif || body.motif.trim().length === 0) return c.json({ erreur: "Le motif du refus est obligatoire." }, 400);

  const db = createDb(c.env.DB);
  const paiement = (await db.select().from(paiementsTable).where(eq(paiementsTable.id, id)).limit(1))[0];
  if (!paiement) return c.json({ erreur: "Paiement introuvable." }, 404);
  if (paiement.origine !== "declare_membre" || paiement.statut !== "en_attente_validation") {
    return c.json({ erreur: "Ce paiement n'est pas (ou plus) une déclaration en attente." }, 409);
  }

  await db.update(paiementsTable).set({ statut: "refuse", motifAnnulation: body.motif, validePar: utilisateur.id }).where(eq(paiementsTable.id, id));

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "paiement.refuser_declaration",
    cible: `paiement:${id}`,
    details: { motif: body.motif, compteNumero: paiement.compteNumero, montant: paiement.montant },
  });

  await notifierMembre(
    db,
    c.env,
    paiement.compteNumero,
    "Déclaration de paiement refusée",
    `Votre déclaration de ${euros(paiement.montant)} pour ${paiement.moisConcerne?.slice(0, 7) ?? "—"} a été refusée : ${body.motif}. Vous pouvez la corriger et la renvoyer.`
  );

  return c.json({ ok: true });
});

paiementsRouter.get("/especes/caisse", async (c) => {
  const db = createDb(c.env.DB);
  const lignes = await db
    .select({
      id: paiementsTable.id,
      compteNumero: paiementsTable.compteNumero,
      nomPayeur: comptesTable.nomPayeur,
      prenomsPayeur: comptesTable.prenomsPayeur,
      moisConcerne: paiementsTable.moisConcerne,
      montant: paiementsTable.montant,
      datePaiement: paiementsTable.datePaiement,
      creeLe: paiementsTable.creeLe,
    })
    .from(paiementsTable)
    .innerJoin(comptesTable, eq(paiementsTable.compteNumero, comptesTable.numero))
    .where(and(eq(paiementsTable.mode, "Especes"), eq(paiementsTable.statut, "valide"), isNull(paiementsTable.remiseId)))
    .orderBy(paiementsTable.creeLe);

  const maintenant = Date.now();
  const resultats = lignes.map((l) => {
    const jours = Math.floor((maintenant - new Date(l.creeLe).getTime()) / (1000 * 60 * 60 * 24));
    return { ...l, joursEcoules: jours };
  });

  return c.json({
    total: resultats.reduce((s, l) => s + l.montant, 0),
    nombre: resultats.length,
    alerteAgees: resultats.filter((l) => l.joursEcoules > 15).length,
    resultats,
  });
});

paiementsRouter.get("/especes/remises", exigerRole("Administrateur", "Tresorier", "Comptable", "LectureSeule"), async (c) => {
  const db = createDb(c.env.DB);
  const lignes = await db.select().from(remisesBanque).orderBy(desc(remisesBanque.date));
  return c.json({ resultats: lignes });
});

paiementsRouter.post("/especes/remises", exigerRole("Administrateur", "Tresorier"), async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req
    .json<{ date?: string; montant?: number; paiementIds?: number[]; ecartMotif?: string }>()
    .catch(() => ({}) as { date?: string; montant?: number; paiementIds?: number[]; ecartMotif?: string });

  if (!body.date || typeof body.montant !== "number" || !Array.isArray(body.paiementIds) || body.paiementIds.length === 0) {
    return c.json({ erreur: "Date, montant et au moins un paiement sont requis." }, 400);
  }

  const db = createDb(c.env.DB);
  const lignesPaiements = await db.select().from(paiementsTable).where(eq(paiementsTable.mode, "Especes"));
  const selection = lignesPaiements.filter((p) => body.paiementIds!.includes(p.id));

  if (selection.length !== body.paiementIds.length) return c.json({ erreur: "Un ou plusieurs paiements sont introuvables." }, 404);
  if (selection.some((p) => p.remiseId !== null)) return c.json({ erreur: "Un paiement sélectionné est déjà déposé." }, 409);

  const totalPaiements = selection.reduce((s, p) => s + p.montant, 0);
  const ecart = body.montant - totalPaiements;
  if (ecart !== 0 && !body.ecartMotif?.trim()) {
    return c.json({ erreur: "Un écart entre le montant déposé et le total sélectionné exige un motif." }, 400);
  }

  const maintenant = new Date().toISOString();
  const resultat = await db
    .insert(remisesBanque)
    .values({
      date: body.date,
      montant: body.montant,
      totalPaiements,
      ecartMotif: ecart !== 0 ? body.ecartMotif! : null,
      deposePar: utilisateur.id,
      creeLe: maintenant,
    })
    .returning({ id: remisesBanque.id });

  const remiseId = resultat[0]!.id;
  for (const p of selection) {
    await db.update(paiementsTable).set({ remiseId }).where(eq(paiementsTable.id, p.id));
  }

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "remise.creer",
    cible: `remise:${remiseId}`,
    details: { montant: body.montant, totalPaiements, ecart, nbPaiements: selection.length },
  });

  if (ecart !== 0) {
    await notifierRole(db, c.env, "ecart_remise", {
      titre: "Écart constaté sur une remise en banque",
      message: `Écart de ${euros(Math.abs(ecart))} (${ecart > 0 ? "déposé en plus" : "déposé en moins"}) sur la remise du ${body.date} — motif : ${body.ecartMotif}.`,
      lien: "/caisse",
    });
  }

  return c.json({ ok: true, remiseId }, 201);
});

export default paiementsRouter;
