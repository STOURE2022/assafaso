import { Hono } from "hono";
import { comptes as comptesTable, createDb, demandesAdhesion, parametresAssociation as parametresTable } from "@asofaso/db";
import { desc, eq } from "drizzle-orm";
import { fraisAdhesionSelonAge } from "@asofaso/core";
import { exigerRole } from "../middleware/roles";
import { consignerAudit } from "../lib/audit";
import { notifierRole } from "../lib/notifications";
import type { Env, Variables } from "../types";

const demandesAdhesionRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

const exigerGestion = exigerRole("admin_web", "Administrateur");

const FORMULES = ["Famille", "Individuel"] as const;

// Inscription depuis le site public : aucune session requise, c'est le point
// d'entrée public du formulaire "Adhésion" (section 4.F du cahier des charges).
demandesAdhesionRouter.post("/", async (c) => {
  const body = await c.req
    .json<{ nom?: string; prenoms?: string; dateNaissance?: string; telephone?: string; email?: string; formuleSouhaitee?: string; message?: string }>()
    .catch(() => ({}) as Record<string, never>);

  if (!body.nom?.trim() || !body.prenoms?.trim() || !body.telephone?.trim()) {
    return c.json({ erreur: "Nom, prénoms et téléphone sont requis." }, 400);
  }
  if (!body.formuleSouhaitee || !FORMULES.includes(body.formuleSouhaitee as (typeof FORMULES)[number])) {
    return c.json({ erreur: "La formule souhaitée (Famille ou Individuel) est requise." }, 400);
  }

  const db = createDb(c.env.DB);
  const maintenant = new Date().toISOString();
  const insertion = await db
    .insert(demandesAdhesion)
    .values({
      nom: body.nom.trim(),
      prenoms: body.prenoms.trim(),
      dateNaissance: body.dateNaissance ?? null,
      telephone: body.telephone.trim(),
      email: body.email?.trim() || null,
      formuleSouhaitee: body.formuleSouhaitee as (typeof FORMULES)[number],
      message: body.message?.trim() || null,
      creeLe: maintenant,
    })
    .returning();

  await consignerAudit(c.env.DB, {
    utilisateurId: null,
    action: "demande_adhesion.creer",
    cible: `demande_adhesion:${insertion[0]!.id}`,
    details: { nom: body.nom, prenoms: body.prenoms, formuleSouhaitee: body.formuleSouhaitee },
  });

  await notifierRole(db, c.env, "demande_adhesion", {
    titre: "Nouvelle demande d'adhésion en ligne",
    message: `${body.nom.trim()} ${body.prenoms.trim()} — formule ${body.formuleSouhaitee}`,
  });

  return c.json({ ok: true }, 201);
});

demandesAdhesionRouter.get("/", exigerGestion, async (c) => {
  const statutFiltre = c.req.query("statut");
  const db = createDb(c.env.DB);
  const lignes = await db.select().from(demandesAdhesion).orderBy(desc(demandesAdhesion.creeLe));
  const resultats = statutFiltre ? lignes.filter((l) => l.statut === statutFiltre) : lignes;
  return c.json({ resultats });
});

/**
 * Validation : crée le compte réel, sur le même modèle que `POST /api/comptes`
 * (apps/api/src/routes/comptes.ts) — le N° adhérent (6 chiffres) reste choisi
 * par le personnel, il n'y a pas de numérotation automatique dans ASOFASO.
 */
demandesAdhesionRouter.post("/:id/valider", exigerGestion, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req.json<{ numero?: number; debutCotisation?: string }>().catch(() => ({}) as { numero?: number; debutCotisation?: string });

  const numero = Number(body.numero);
  if (!Number.isInteger(numero) || numero < 100000 || numero > 999999) {
    return c.json({ erreur: "Le N° adhérent doit comporter 6 chiffres." }, 400);
  }
  if (!body.debutCotisation) return c.json({ erreur: "Le début de cotisation est requis." }, 400);

  const db = createDb(c.env.DB);
  const demande = (await db.select().from(demandesAdhesion).where(eq(demandesAdhesion.id, id)).limit(1))[0];
  if (!demande) return c.json({ erreur: "Demande introuvable." }, 404);
  if (demande.statut !== "EnAttente") return c.json({ erreur: "Cette demande a déjà été traitée." }, 409);

  const dejaPris = (await db.select({ numero: comptesTable.numero }).from(comptesTable).where(eq(comptesTable.numero, numero)).limit(1))[0];
  if (dejaPris) return c.json({ erreur: `Le N° ${numero} existe déjà.` }, 409);

  const parametres = (await db.select().from(parametresTable).where(eq(parametresTable.id, 1)).limit(1))[0];
  const fraisAdhesionDus = parametres
    ? fraisAdhesionSelonAge(demande.formuleSouhaitee, demande.dateNaissance, new Date(body.debutCotisation), {
        fraisAdhesionStandard: parametres.fraisAdhesionStandard,
        fraisAdhesionSenior: parametres.fraisAdhesionSenior,
        ageSeniorMin: parametres.ageSeniorMin,
        ageSeniorMax: parametres.ageSeniorMax,
      })
    : 12000;

  const maintenant = new Date().toISOString();
  await db.insert(comptesTable).values({
    numero,
    nomPayeur: demande.nom,
    prenomsPayeur: demande.prenoms,
    formule: demande.formuleSouhaitee,
    statut: "Actif",
    debutCotisation: body.debutCotisation,
    fraisAdhesionDus,
    telephone: demande.telephone,
    email: demande.email,
    consentementService: true,
    consentementAnnonces: false,
    creeLe: maintenant,
  });

  await db
    .update(demandesAdhesion)
    .set({ statut: "Validee", compteNumeroCree: numero, traiteLe: maintenant, traiteParUtilisateurId: utilisateur.id })
    .where(eq(demandesAdhesion.id, id));

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "demande_adhesion.valider",
    cible: `compte:${numero}`,
    details: { demandeId: id, numero },
  });

  return c.json({ ok: true, numero }, 201);
});

demandesAdhesionRouter.post("/:id/refuser", exigerGestion, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req.json<{ motif?: string }>().catch(() => ({}) as { motif?: string });
  const motif = (body.motif ?? "").trim();
  if (!motif) return c.json({ erreur: "Le motif du refus est requis." }, 400);

  const db = createDb(c.env.DB);
  const demande = (await db.select().from(demandesAdhesion).where(eq(demandesAdhesion.id, id)).limit(1))[0];
  if (!demande) return c.json({ erreur: "Demande introuvable." }, 404);
  if (demande.statut !== "EnAttente") return c.json({ erreur: "Cette demande a déjà été traitée." }, 409);

  const maintenant = new Date().toISOString();
  await db
    .update(demandesAdhesion)
    .set({ statut: "Refusee", motifRefus: motif, traiteLe: maintenant, traiteParUtilisateurId: utilisateur.id })
    .where(eq(demandesAdhesion.id, id));

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "demande_adhesion.refuser",
    cible: `demande_adhesion:${id}`,
    details: { motif },
  });

  return c.json({ ok: true });
});

export default demandesAdhesionRouter;
