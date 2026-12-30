import { Hono } from "hono";
import {
  comptes as comptesTable,
  createDb,
  paiements as paiementsTable,
  parametresAssociation,
  relevesBancaires,
  relevesLignes,
  utilisateurs as utilisateursTable,
} from "@asofaso/db";
import { desc, eq } from "drizzle-orm";
import { exigerRole } from "../middleware/roles";
import { chargerParametresTarifs } from "../lib/parametresTarifs";
import { calculerSuggestionAvecIA, masquerIban, rapprocherLigne, type CandidatCompte } from "../lib/releveRapprochement";
import { consignerAudit } from "../lib/audit";
import type { Env, Variables } from "../types";

const relevesRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// Matrice des droits (section 3) : Relevés bancaires et rapprochement =
// Administrateur et Trésorier (E), Comptable (L) — ni Secrétaire ni Lecture seule.
relevesRouter.use("*", exigerRole("Administrateur", "Tresorier", "Comptable"));
const exigerEcriture = exigerRole("Administrateur", "Tresorier");

const MODES = ["Virement", "Wero", "Cheque", "Carte", "Autre"] as const;

relevesRouter.post("/import", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req
    .json<{
      nomFichier?: string;
      lignes?: Array<{ date?: string; libelle?: string; montant?: number; empreinte?: string; numeroAdherent?: number; modePaiement?: string }>;
    }>()
    .catch(() => ({}) as Record<string, never>);

  const nomFichier = (body.nomFichier ?? "").trim() || "relevé.csv";
  const lignesEntrantes = (body.lignes ?? []).filter(
    (
      l
    ): l is { date: string; libelle: string; montant: number; empreinte: string; numeroAdherent?: number; modePaiement?: string } =>
      !!l.date && !!l.libelle && typeof l.montant === "number" && !!l.empreinte
  );
  if (lignesEntrantes.length === 0) return c.json({ erreur: "Aucune ligne exploitable dans ce fichier." }, 400);

  const db = createDb(c.env.DB);

  // Détection des doublons par empreinte (section 5.5) : une ligne déjà vue
  // lors d'un import précédent n'est jamais réinsérée.
  const empreintesExistantes = new Set(
    (await db.select({ empreinte: relevesLignes.empreinte }).from(relevesLignes)).map((r) => r.empreinte)
  );
  const nouvelles = lignesEntrantes.filter((l) => !empreintesExistantes.has(l.empreinte));
  const nbDoublons = lignesEntrantes.length - nouvelles.length;

  const comptesActifs = (await db.select().from(comptesTable)).filter((cc) => cc.statut === "Actif");
  const candidats: CandidatCompte[] = comptesActifs.map((cc) => ({
    numero: cc.numero,
    nomPayeur: cc.nomPayeur,
    prenomsPayeur: cc.prenomsPayeur,
    formule: cc.formule,
  }));
  const numerosActifs = new Set(comptesActifs.map((cc) => cc.numero));
  const comptesAvecHistorique = new Set(
    (await db.select({ compteNumero: paiementsTable.compteNumero }).from(paiementsTable).where(eq(paiementsTable.origine, "releve_bancaire"))).map(
      (p) => p.compteNumero
    )
  );
  const { params } = await chargerParametresTarifs(c.env.DB);
  const parametresLigne = (await db.select().from(parametresAssociation).where(eq(parametresAssociation.id, 1)).limit(1))[0];
  const validationAutoActive = parametresLigne?.validationAutoReleveActive ?? false;
  const seuilAuto = parametresLigne?.seuilValidationAutoReleve ?? 90;

  const maintenant = new Date().toISOString();
  const insertionReleve = await db
    .insert(relevesBancaires)
    .values({ nomFichier, nbLignes: lignesEntrantes.length, nbDoublons, importePar: utilisateur.id, creeLe: maintenant })
    .returning({ id: relevesBancaires.id });
  const releveId = insertionReleve[0]!.id;

  const MODES_VALIDES = ["Virement", "Wero", "Cheque", "Carte", "Autre"] as const;

  let nbRapprocheesAuto = 0;
  for (const ligne of nouvelles) {
    const horsPerimetre = ligne.montant <= 0;
    // Jamais présent dans un export bancaire brut — seulement si l'association
    // a ajouté elle-même cette colonne avant import. Dans ce cas, on fait
    // confiance à cette correspondance exacte plutôt que de deviner (score
    // maximal, pas d'appel IA/heuristique nécessaire pour cette ligne).
    const correspondanceExacte = ligne.numeroAdherent && numerosActifs.has(ligne.numeroAdherent) ? ligne.numeroAdherent : null;
    const suggestion = horsPerimetre
      ? null
      : correspondanceExacte
        ? { numero: correspondanceExacte, score: 100, viaIA: false }
        : await calculerSuggestionAvecIA(c.env, ligne, candidats, params, comptesAvecHistorique);
    const modeSuggere =
      ligne.modePaiement && (MODES_VALIDES as readonly string[]).includes(ligne.modePaiement)
        ? (ligne.modePaiement as (typeof MODES_VALIDES)[number])
        : null;

    const insertionLigne = await db
      .insert(relevesLignes)
      .values({
        releveId,
        date: ligne.date,
        libelle: ligne.libelle,
        montant: ligne.montant,
        empreinte: ligne.empreinte,
        statut: horsPerimetre ? "HorsPerimetre" : "NonRapprochee",
        compteSuggereNumero: suggestion?.numero ?? null,
        scoreSuggestion: suggestion?.score ?? 0,
        suggestionIa: suggestion?.viaIA ?? false,
        modeSuggere,
        creeLe: maintenant,
      })
      .returning({ id: relevesLignes.id });

    if (validationAutoActive && suggestion && suggestion.score >= seuilAuto) {
      try {
        await rapprocherLigne(c.env, db, {
          ligneId: insertionLigne[0]!.id,
          compteNumero: suggestion.numero,
          mode: modeSuggere ?? "Virement",
          utilisateurId: utilisateur.id,
          params,
        });
        nbRapprocheesAuto++;
      } catch {
        // Ne bloque jamais l'import : la ligne reste "NonRapprochee" pour traitement manuel.
      }
    }
  }

  if (nbRapprocheesAuto > 0) {
    await db.update(relevesBancaires).set({ nbRapprocheesAuto }).where(eq(relevesBancaires.id, releveId));
  }

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "releve.importer",
    cible: `releve:${releveId}`,
    details: { nomFichier, nbLignes: lignesEntrantes.length, nbDoublons, nbRapprocheesAuto },
  });

  return c.json({ ok: true, id: releveId, nbLignes: lignesEntrantes.length, nbDoublons, nbRapprocheesAuto }, 201);
});

relevesRouter.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const imports = await db
    .select({
      id: relevesBancaires.id,
      nomFichier: relevesBancaires.nomFichier,
      nbLignes: relevesBancaires.nbLignes,
      nbDoublons: relevesBancaires.nbDoublons,
      nbRapprocheesAuto: relevesBancaires.nbRapprocheesAuto,
      creeLe: relevesBancaires.creeLe,
      importeParNom: utilisateursTable.nom,
    })
    .from(relevesBancaires)
    .leftJoin(utilisateursTable, eq(relevesBancaires.importePar, utilisateursTable.id))
    .orderBy(desc(relevesBancaires.creeLe));

  const toutesLesLignes = await db.select({ releveId: relevesLignes.releveId, statut: relevesLignes.statut }).from(relevesLignes);
  const compteurs = new Map<number, { nonRapprochees: number; rapprochees: number }>();
  for (const l of toutesLesLignes) {
    const c = compteurs.get(l.releveId) ?? { nonRapprochees: 0, rapprochees: 0 };
    if (l.statut === "NonRapprochee") c.nonRapprochees++;
    if (l.statut === "Rapprochee") c.rapprochees++;
    compteurs.set(l.releveId, c);
  }

  const resultats = imports.map((imp) => ({ ...imp, ...(compteurs.get(imp.id) ?? { nonRapprochees: 0, rapprochees: 0 }) }));
  return c.json({ resultats });
});

relevesRouter.get("/lignes/a-traiter", async (c) => {
  const db = createDb(c.env.DB);
  const lignes = await db
    .select({
      id: relevesLignes.id,
      releveId: relevesLignes.releveId,
      date: relevesLignes.date,
      libelle: relevesLignes.libelle,
      montant: relevesLignes.montant,
      scoreSuggestion: relevesLignes.scoreSuggestion,
      suggestionIa: relevesLignes.suggestionIa,
      modeSuggere: relevesLignes.modeSuggere,
      compteSuggereNumero: relevesLignes.compteSuggereNumero,
      compteSuggereNom: comptesTable.nomPayeur,
      compteSuggerePrenoms: comptesTable.prenomsPayeur,
    })
    .from(relevesLignes)
    .leftJoin(comptesTable, eq(relevesLignes.compteSuggereNumero, comptesTable.numero))
    .where(eq(relevesLignes.statut, "NonRapprochee"))
    .orderBy(desc(relevesLignes.scoreSuggestion), desc(relevesLignes.date));

  const resultats = lignes.map((l) => ({ ...l, libelle: masquerIban(l.libelle) }));
  return c.json({ resultats });
});

relevesRouter.get("/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const db = createDb(c.env.DB);

  const releve = (
    await db
      .select({
        id: relevesBancaires.id,
        nomFichier: relevesBancaires.nomFichier,
        nbLignes: relevesBancaires.nbLignes,
        nbDoublons: relevesBancaires.nbDoublons,
        nbRapprocheesAuto: relevesBancaires.nbRapprocheesAuto,
        creeLe: relevesBancaires.creeLe,
        importeParNom: utilisateursTable.nom,
      })
      .from(relevesBancaires)
      .leftJoin(utilisateursTable, eq(relevesBancaires.importePar, utilisateursTable.id))
      .where(eq(relevesBancaires.id, id))
      .limit(1)
  )[0];
  if (!releve) return c.json({ erreur: "Import introuvable." }, 404);

  const lignes = await db
    .select({
      id: relevesLignes.id,
      date: relevesLignes.date,
      libelle: relevesLignes.libelle,
      montant: relevesLignes.montant,
      statut: relevesLignes.statut,
      scoreSuggestion: relevesLignes.scoreSuggestion,
      suggestionIa: relevesLignes.suggestionIa,
      modeSuggere: relevesLignes.modeSuggere,
      compteSuggereNumero: relevesLignes.compteSuggereNumero,
      compteSuggereNom: comptesTable.nomPayeur,
      compteSuggerePrenoms: comptesTable.prenomsPayeur,
    })
    .from(relevesLignes)
    .leftJoin(comptesTable, eq(relevesLignes.compteSuggereNumero, comptesTable.numero))
    .where(eq(relevesLignes.releveId, id))
    .orderBy(desc(relevesLignes.date));

  return c.json({ releve, lignes: lignes.map((l) => ({ ...l, libelle: masquerIban(l.libelle) })) });
});

relevesRouter.post("/lignes/:id/rapprocher", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req.json<{ compteNumero?: number; mode?: string }>().catch(() => ({}) as Record<string, never>);

  if (!body.compteNumero) return c.json({ erreur: "Compte requis." }, 400);
  if (!body.mode || !MODES.includes(body.mode as (typeof MODES)[number])) return c.json({ erreur: "Mode de paiement invalide." }, 400);

  const db = createDb(c.env.DB);
  const { params } = await chargerParametresTarifs(c.env.DB);

  try {
    const resultat = await rapprocherLigne(c.env, db, {
      ligneId: id,
      compteNumero: body.compteNumero,
      mode: body.mode as (typeof MODES)[number],
      utilisateurId: utilisateur.id,
      params,
    });

    await consignerAudit(c.env.DB, {
      utilisateurId: utilisateur.id,
      action: "releve_ligne.rapprocher",
      cible: `releve_ligne:${id}`,
      details: { compteNumero: body.compteNumero, mode: body.mode, ...resultat },
    });

    return c.json({ ok: true, ...resultat });
  } catch (e) {
    return c.json({ erreur: e instanceof Error ? e.message : "Erreur lors du rapprochement." }, 400);
  }
});

relevesRouter.post("/lignes/:id/ignorer", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));

  const db = createDb(c.env.DB);
  const ligne = (await db.select().from(relevesLignes).where(eq(relevesLignes.id, id)).limit(1))[0];
  if (!ligne) return c.json({ erreur: "Ligne introuvable." }, 404);
  if (ligne.statut === "Rapprochee") return c.json({ erreur: "Cette ligne est déjà rapprochée." }, 409);

  await db.update(relevesLignes).set({ statut: "Ignoree" }).where(eq(relevesLignes.id, id));
  await consignerAudit(c.env.DB, { utilisateurId: utilisateur.id, action: "releve_ligne.ignorer", cible: `releve_ligne:${id}` });

  return c.json({ ok: true });
});

relevesRouter.post("/lignes/:id/reactiver", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));

  const db = createDb(c.env.DB);
  const ligne = (await db.select().from(relevesLignes).where(eq(relevesLignes.id, id)).limit(1))[0];
  if (!ligne) return c.json({ erreur: "Ligne introuvable." }, 404);
  if (ligne.statut !== "Ignoree") return c.json({ erreur: "Cette ligne n'est pas ignorée." }, 409);

  await db.update(relevesLignes).set({ statut: "NonRapprochee" }).where(eq(relevesLignes.id, id));
  await consignerAudit(c.env.DB, { utilisateurId: utilisateur.id, action: "releve_ligne.reactiver", cible: `releve_ligne:${id}` });

  return c.json({ ok: true });
});

export default relevesRouter;
