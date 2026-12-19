import { Hono } from "hono";
import {
  comptes as comptesTable,
  createDb,
  dossiersDeces,
  dossiersDecesNotes,
  personnes as personnesTable,
  utilisateurs as utilisateursTable,
} from "@asofaso/db";
import { desc, eq, isNotNull } from "drizzle-orm";
import { exigerRole } from "../middleware/roles";
import { consignerAudit } from "../lib/audit";
import type { Env, Variables } from "../types";

const dossiersRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// Matrice des droits (section 3) : Dossiers de décès = Administrateur et
// Secrétaire uniquement — ni le Trésorier, ni les autres rôles n'y accèdent.
dossiersRouter.use("*", exigerRole("Administrateur", "Secretaire"));

dossiersRouter.get("/", async (c) => {
  const db = createDb(c.env.DB);

  // Un dossier par personne décédée : crée celui des décès déjà connus (import,
  // ou décès signalé par ailleurs) qui n'en ont pas encore.
  const personnesDecedees = await db.select().from(personnesTable).where(isNotNull(personnesTable.dateDeces));
  const dossiersExistants = await db.select().from(dossiersDeces);
  const dossierParPersonne = new Map(dossiersExistants.map((d) => [d.personneId, d]));

  const maintenant = new Date().toISOString();
  for (const p of personnesDecedees) {
    if (dossierParPersonne.has(p.id)) continue;
    const insertion = await db
      .insert(dossiersDeces)
      .values({ personneId: p.id, compteNumero: p.compteNumero, statut: "Ouvert", creeLe: maintenant })
      .returning();
    const dossier = insertion[0]!;
    dossierParPersonne.set(p.id, dossier);
    await db.insert(dossiersDecesNotes).values({
      dossierId: dossier.id,
      texte: "Dossier créé automatiquement : décès détecté sur la fiche personne.",
      auteurId: null,
      creeLe: maintenant,
    });
  }

  const lignes = await db
    .select({
      id: dossiersDeces.id,
      statut: dossiersDeces.statut,
      obseques: dossiersDeces.obseques,
      creeLe: dossiersDeces.creeLe,
      compteNumero: dossiersDeces.compteNumero,
      personneId: dossiersDeces.personneId,
      personneNom: personnesTable.nom,
      personnePrenom: personnesTable.prenom,
      personneRole: personnesTable.role,
      dateDeces: personnesTable.dateDeces,
      compteNomPayeur: comptesTable.nomPayeur,
      comptePrenomsPayeur: comptesTable.prenomsPayeur,
      compteStatut: comptesTable.statut,
    })
    .from(dossiersDeces)
    .innerJoin(personnesTable, eq(dossiersDeces.personneId, personnesTable.id))
    .innerJoin(comptesTable, eq(dossiersDeces.compteNumero, comptesTable.numero))
    .orderBy(desc(dossiersDeces.creeLe));

  return c.json({ resultats: lignes });
});

dossiersRouter.get("/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const db = createDb(c.env.DB);

  const ligne = (
    await db
      .select({
        id: dossiersDeces.id,
        statut: dossiersDeces.statut,
        obseques: dossiersDeces.obseques,
        creeLe: dossiersDeces.creeLe,
        compteNumero: dossiersDeces.compteNumero,
        personneId: dossiersDeces.personneId,
        personneNom: personnesTable.nom,
        personnePrenom: personnesTable.prenom,
        personneRole: personnesTable.role,
        dateDeces: personnesTable.dateDeces,
        compteNomPayeur: comptesTable.nomPayeur,
        comptePrenomsPayeur: comptesTable.prenomsPayeur,
        compteStatut: comptesTable.statut,
      })
      .from(dossiersDeces)
      .innerJoin(personnesTable, eq(dossiersDeces.personneId, personnesTable.id))
      .innerJoin(comptesTable, eq(dossiersDeces.compteNumero, comptesTable.numero))
      .where(eq(dossiersDeces.id, id))
      .limit(1)
  )[0];
  if (!ligne) return c.json({ erreur: "Dossier introuvable." }, 404);

  const lignesNotes = await db
    .select({
      id: dossiersDecesNotes.id,
      texte: dossiersDecesNotes.texte,
      creeLe: dossiersDecesNotes.creeLe,
      auteurNom: utilisateursTable.nom,
    })
    .from(dossiersDecesNotes)
    .leftJoin(utilisateursTable, eq(dossiersDecesNotes.auteurId, utilisateursTable.id))
    .where(eq(dossiersDecesNotes.dossierId, id))
    .orderBy(dossiersDecesNotes.creeLe);

  return c.json({ dossier: ligne, notes: lignesNotes });
});

dossiersRouter.put("/:id", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req
    .json<{ statut?: string; obseques?: string }>()
    .catch(() => ({}) as { statut?: string; obseques?: string });

  const STATUTS = ["Ouvert", "En cours", "Clôturé"] as const;
  const db = createDb(c.env.DB);
  const existant = (await db.select().from(dossiersDeces).where(eq(dossiersDeces.id, id)).limit(1))[0];
  if (!existant) return c.json({ erreur: "Dossier introuvable." }, 404);

  const maj: Record<string, unknown> = { modifieLe: new Date().toISOString() };
  if (body.statut !== undefined) {
    if (!STATUTS.includes(body.statut as (typeof STATUTS)[number])) return c.json({ erreur: "Statut invalide." }, 400);
    maj.statut = body.statut;
  }
  if (body.obseques !== undefined) maj.obseques = body.obseques;

  await db.update(dossiersDeces).set(maj).where(eq(dossiersDeces.id, id));

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "dossier_deces.modifier",
    cible: `dossier:${id}`,
    details: maj,
  });

  const apres = (await db.select().from(dossiersDeces).where(eq(dossiersDeces.id, id)).limit(1))[0];
  return c.json(apres);
});

dossiersRouter.post("/:id/notes", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req.json<{ texte?: string }>().catch(() => ({}) as { texte?: string });
  if (!body.texte || !body.texte.trim()) return c.json({ erreur: "Le texte de la note est obligatoire." }, 400);

  const db = createDb(c.env.DB);
  const dossier = (await db.select().from(dossiersDeces).where(eq(dossiersDeces.id, id)).limit(1))[0];
  if (!dossier) return c.json({ erreur: "Dossier introuvable." }, 404);

  const maintenant = new Date().toISOString();
  await db.insert(dossiersDecesNotes).values({ dossierId: id, texte: body.texte.trim(), auteurId: utilisateur.id, creeLe: maintenant });

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "dossier_deces.ajouter_note",
    cible: `dossier:${id}`,
  });

  return c.json({ ok: true }, 201);
});

// Correction d'une entrée de la chronologie en cas d'erreur (date ou texte mal
// saisi) : édition libre du texte, y compris pour les entrées automatiques.
dossiersRouter.put("/:id/notes/:noteId", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const noteId = Number(c.req.param("noteId"));
  const body = await c.req.json<{ texte?: string }>().catch(() => ({}) as { texte?: string });
  if (!body.texte || !body.texte.trim()) return c.json({ erreur: "Le texte de la note est obligatoire." }, 400);

  const db = createDb(c.env.DB);
  const note = (await db.select().from(dossiersDecesNotes).where(eq(dossiersDecesNotes.id, noteId)).limit(1))[0];
  if (!note || note.dossierId !== id) return c.json({ erreur: "Note introuvable." }, 404);

  await db.update(dossiersDecesNotes).set({ texte: body.texte.trim() }).where(eq(dossiersDecesNotes.id, noteId));

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "dossier_deces.modifier_note",
    cible: `dossier:${id}`,
    details: { noteId, texte: body.texte.trim() },
  });

  return c.json({ ok: true });
});

dossiersRouter.delete("/:id/notes/:noteId", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const noteId = Number(c.req.param("noteId"));

  const db = createDb(c.env.DB);
  const note = (await db.select().from(dossiersDecesNotes).where(eq(dossiersDecesNotes.id, noteId)).limit(1))[0];
  if (!note || note.dossierId !== id) return c.json({ erreur: "Note introuvable." }, 404);

  await db.delete(dossiersDecesNotes).where(eq(dossiersDecesNotes.id, noteId));

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "dossier_deces.supprimer_note",
    cible: `dossier:${id}`,
    details: { noteId },
  });

  return c.json({ ok: true });
});

// Signale un décès : fixe personnes.date_deces et crée le dossier en une seule
// étape (plutôt que d'attendre un futur import). Refusé si déjà signalé.
dossiersRouter.post("/signaler", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req
    .json<{ personneId?: number; dateDeces?: string }>()
    .catch(() => ({}) as { personneId?: number; dateDeces?: string });
  if (!body.personneId || !body.dateDeces) return c.json({ erreur: "Personne et date de décès requis." }, 400);

  const db = createDb(c.env.DB);
  const personne = (await db.select().from(personnesTable).where(eq(personnesTable.id, body.personneId)).limit(1))[0];
  if (!personne) return c.json({ erreur: "Personne introuvable." }, 404);
  if (personne.dateDeces) return c.json({ erreur: "Le décès de cette personne est déjà signalé." }, 409);

  await db.update(personnesTable).set({ dateDeces: body.dateDeces }).where(eq(personnesTable.id, personne.id));

  const maintenant = new Date().toISOString();
  const insertion = await db
    .insert(dossiersDeces)
    .values({ personneId: personne.id, compteNumero: personne.compteNumero, statut: "Ouvert", creePar: utilisateur.id, creeLe: maintenant })
    .returning();
  const dossier = insertion[0]!;

  await db.insert(dossiersDecesNotes).values({
    dossierId: dossier.id,
    texte: "Décès signalé.",
    auteurId: utilisateur.id,
    creeLe: maintenant,
  });

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "dossier_deces.signaler",
    cible: `compte:${personne.compteNumero}`,
    details: { personneId: personne.id, dateDeces: body.dateDeces },
  });

  return c.json({ ok: true, dossierId: dossier.id }, 201);
});

export default dossiersRouter;
