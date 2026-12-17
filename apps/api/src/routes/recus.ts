import { Hono } from "hono";
import { comptes as comptesTable, createDb, paiements as paiementsTable, recus as recusTable } from "@asofaso/db";
import { desc, eq, ne } from "drizzle-orm";
import { exigerRole } from "../middleware/roles";
import { assurerRecuPourPaiement } from "../lib/recus";
import { consignerAudit } from "../lib/audit";
import type { Env, Variables } from "../types";

const recusRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// Matrice des droits (section 3) : Reçus = Administrateur et Trésorier (E),
// Secrétaire, Comptable et Lecture seule (L). Aucun rôle n'en est exclu.
recusRouter.use("*", exigerRole("Administrateur", "Tresorier", "Secretaire", "Comptable", "LectureSeule"));

recusRouter.get("/", async (c) => {
  const annee = c.req.query("annee");
  const recherche = c.req.query("recherche")?.toLowerCase();

  const db = createDb(c.env.DB);
  const lignes = await db
    .select({
      id: recusTable.id,
      numero: recusTable.numero,
      annee: recusTable.annee,
      type: recusTable.type,
      compteNumero: recusTable.compteNumero,
      nomPayeur: comptesTable.nomPayeur,
      prenomsPayeur: comptesTable.prenomsPayeur,
      periodeLibelle: recusTable.periodeLibelle,
      montant: recusTable.montant,
      recuOrigineId: recusTable.recuOrigineId,
      genereLe: recusTable.genereLe,
      paiementId: recusTable.paiementId,
    })
    .from(recusTable)
    .innerJoin(comptesTable, eq(recusTable.compteNumero, comptesTable.numero))
    // Les reçus annuels (récapitulatifs, sans paiement associé) ont leur propre
    // écran de gestion : /recus-annuels, cf. apps/api/src/routes/recusAnnuels.ts.
    .where(ne(recusTable.type, "RecuAnnuel"))
    .orderBy(desc(recusTable.genereLe));

  const paiementsLignes = await db
    .select({
      id: paiementsTable.id,
      mode: paiementsTable.mode,
      statut: paiementsTable.statut,
      typeAnnulation: paiementsTable.typeAnnulation,
      dateRemboursement: paiementsTable.dateRemboursement,
    })
    .from(paiementsTable);
  const paiementParId = new Map(paiementsLignes.map((p) => [p.id, p]));
  const avoirParOrigine = new Map(lignes.filter((l) => l.recuOrigineId !== null).map((l) => [l.recuOrigineId as number, l.numero]));
  const numeroParId = new Map(lignes.map((l) => [l.id, l.numero]));

  let resultats = lignes.map((l) => {
    const paiement = l.paiementId !== null ? paiementParId.get(l.paiementId) : undefined;
    return {
      id: l.id,
      numero: l.numero,
      annee: l.annee,
      type: l.type,
      date: l.genereLe,
      compteNumero: l.compteNumero,
      nomPayeur: l.nomPayeur,
      prenomsPayeur: l.prenomsPayeur,
      periodeLibelle: l.periodeLibelle,
      montant: l.montant,
      mode: l.type === "Avoir" ? null : paiement?.mode ?? null,
      paiementAnnule: l.type === "Recu" && paiement?.statut === "annule",
      typeAnnulation: l.type === "Recu" ? paiement?.typeAnnulation ?? null : null,
      dateRemboursement: l.type === "Recu" ? paiement?.dateRemboursement ?? null : null,
      avoirLie: l.type === "Recu" ? avoirParOrigine.get(l.id) ?? null : null,
      recuOrigineNumero: l.type === "Avoir" && l.recuOrigineId !== null ? numeroParId.get(l.recuOrigineId) ?? null : null,
    };
  });

  if (annee) resultats = resultats.filter((r) => String(r.annee) === annee);
  if (recherche) {
    resultats = resultats.filter(
      (r) =>
        r.numero.toLowerCase().includes(recherche) ||
        String(r.compteNumero).includes(recherche) ||
        r.nomPayeur.toLowerCase().includes(recherche) ||
        r.prenomsPayeur.toLowerCase().includes(recherche)
    );
  }

  return c.json({ resultats });
});

recusRouter.get("/:id/pdf", async (c) => {
  const id = Number(c.req.param("id"));
  const db = createDb(c.env.DB);
  const recu = (await db.select().from(recusTable).where(eq(recusTable.id, id)).limit(1))[0];
  if (!recu) return c.json({ erreur: "Reçu introuvable." }, 404);

  const objet = await c.env.RECUS.get(recu.cheminR2);
  if (!objet) return c.json({ erreur: "Fichier PDF introuvable dans le stockage." }, 404);

  return new Response(objet.body as unknown as BodyInit, {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${recu.numero}.pdf"` },
  });
});

// Téléchargement « à la demande » depuis un écran de paiement : génère le reçu
// (ou l'avoir, si le paiement a été annulé entre-temps) s'il n'existe pas déjà.
recusRouter.get("/paiement/:paiementId/pdf", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const paiementId = Number(c.req.param("paiementId"));
  const db = createDb(c.env.DB);

  const resultat = await assurerRecuPourPaiement(c.env, db, paiementId, utilisateur.id);
  if (!resultat) return c.json({ erreur: "Aucun reçu disponible pour ce paiement." }, 404);

  if (resultat.cree) {
    await consignerAudit(c.env.DB, {
      utilisateurId: utilisateur.id,
      action: "recu.generer",
      cible: `paiement:${paiementId}`,
      details: { numero: resultat.numero },
    });
  }

  const objet = await c.env.RECUS.get(resultat.cheminR2);
  if (!objet) return c.json({ erreur: "Fichier PDF introuvable dans le stockage." }, 404);

  return new Response(objet.body as unknown as BodyInit, {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${resultat.numero}.pdf"` },
  });
});

export default recusRouter;
