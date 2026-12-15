import { Hono } from "hono";
import {
  comptes as comptesTable,
  createDb,
  paiements as paiementsTable,
  personnes as personnesTable,
  recus as recusTable,
  remisesBanque,
} from "@asofaso/db";
import { and, desc, eq, isNull } from "drizzle-orm";
import type { Compte, Paiement } from "@asofaso/core";
import { moisReference } from "@asofaso/core";
import { exigerRole } from "../middleware/roles";
import { chargerParametresTarifs } from "../lib/parametresTarifs";
import { calculerDetailCompte } from "../lib/detailCompte";
import { consignerAudit } from "../lib/audit";
import type { Env, Variables } from "../types";

const exportsRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

exportsRouter.use("*", exigerRole("Administrateur", "Tresorier", "Secretaire", "Comptable"));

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

function masquerTelephone(telephone: string | null, peutVoir: boolean) {
  return peutVoir ? telephone : null;
}

/** Comptable : export sans contacts (téléphones, e-mail), comme en lecture (section 5.10). */
function masquerContactsExport(ligne: Record<string, unknown>, peutVoirContacts: boolean) {
  if (peutVoirContacts) return ligne;
  const { telephone, telephone2, telephone3, telephone4, email, ...reste } = ligne;
  return { ...reste, telephone: null, telephone2: null, telephone3: null, telephone4: null, email: null };
}

exportsRouter.post("/consigner", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req.json<{ type?: string; filtres?: unknown; nombreLignes?: number }>().catch(() => ({}) as Record<string, never>);
  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "export.generer",
    cible: body.type,
    details: { filtres: body.filtres, nombreLignes: body.nombreLignes },
  });
  return c.json({ ok: true });
});

exportsRouter.get("/comptes", async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const peutVoirContacts = utilisateur.role !== "Comptable";

  const recherche = (c.req.query("recherche") ?? "").trim().toLowerCase();
  const statutFiltre = c.req.query("statut") ?? "tous";
  const formuleFiltre = c.req.query("formule") ?? "tous";
  const niveauFiltre = c.req.query("niveau") ?? "tous";
  const statutPaiementFiltre = c.req.query("statutPaiement") ?? "tous";

  const db = createDb(c.env.DB);
  const lignesComptes = await db.select().from(comptesTable);
  const lignesPaiements = await db.select().from(paiementsTable);
  const { params, jourLimite } = await chargerParametresTarifs(c.env.DB);
  const maintenant = new Date();

  const paiementsParCompte = new Map<number, Paiement[]>();
  for (const p of lignesPaiements) {
    const liste = paiementsParCompte.get(p.compteNumero) ?? [];
    liste.push(versPaiement(p));
    paiementsParCompte.set(p.compteNumero, liste);
  }

  let resultats = lignesComptes.map((ligne) => {
    const compte = versCompte(ligne);
    const detail = calculerDetailCompte(compte, paiementsParCompte.get(compte.numero) ?? [], params, maintenant, jourLimite);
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
  if (statutPaiementFiltre !== "tous") resultats = resultats.filter((r) => r.detail.statut === statutPaiementFiltre);

  const sortie = resultats.map((r) =>
    masquerContactsExport(
      {
        numero: r.compte.numero,
        nomPayeur: r.ligne.nomPayeur,
        prenomsPayeur: r.ligne.prenomsPayeur,
        formule: r.compte.formule,
        statut: r.compte.statut,
        telephone: r.ligne.telephone,
        telephone2: r.ligne.telephone2,
        telephone3: r.ligne.telephone3,
        telephone4: r.ligne.telephone4,
        email: r.ligne.email,
        statutLabel: r.detail.statutLabel,
        niveau: r.detail.niveau,
        resteTotal: r.detail.resteTotal,
      },
      peutVoirContacts
    )
  );

  return c.json({ resultats: sortie });
});

exportsRouter.get("/paiements", exigerRole("Administrateur", "Tresorier", "Comptable"), async (c) => {
  const compteNumero = c.req.query("compte");
  const mois = c.req.query("mois");
  const mode = c.req.query("mode");
  const statut = c.req.query("statut");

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
      motifAnnulation: paiementsTable.motifAnnulation,
      creeLe: paiementsTable.creeLe,
    })
    .from(paiementsTable)
    .innerJoin(comptesTable, eq(paiementsTable.compteNumero, comptesTable.numero))
    .orderBy(desc(paiementsTable.creeLe));

  if (compteNumero) lignes = lignes.filter((l) => String(l.compteNumero) === compteNumero || l.nomPayeur.toLowerCase().includes(compteNumero.toLowerCase()));
  if (mois) lignes = lignes.filter((l) => l.moisConcerne === mois);
  if (mode) lignes = lignes.filter((l) => l.mode === mode);
  if (statut) lignes = lignes.filter((l) => l.statut === statut);

  return c.json({ resultats: lignes });
});

exportsRouter.get("/grille-mensuelle", exigerRole("Administrateur", "Tresorier", "Comptable"), async (c) => {
  const annee = Number(c.req.query("annee") ?? new Date().getUTCFullYear());
  const db = createDb(c.env.DB);
  const lignesComptes = await db.select().from(comptesTable);
  const lignesPaiements = await db.select().from(paiementsTable).where(eq(paiementsTable.type, "Cotisation"));

  const resultats = lignesComptes.map((compte) => {
    const parMois: Record<string, number> = {};
    let total = 0;
    for (let m = 1; m <= 12; m++) {
      const mois = `${annee}-${String(m).padStart(2, "0")}-01`;
      const montant = lignesPaiements
        .filter((p) => p.compteNumero === compte.numero && p.moisConcerne === mois && p.statut === "valide")
        .reduce((s, p) => s + p.montant, 0);
      parMois[`mois_${m}`] = montant;
      total += montant;
    }
    return { numero: compte.numero, nomPayeur: compte.nomPayeur, prenomsPayeur: compte.prenomsPayeur, ...parMois, total };
  });

  return c.json({ annee, resultats });
});

exportsRouter.get("/listing-adherents", async (c) => {
  const db = createDb(c.env.DB);
  const lignesComptes = await db.select().from(comptesTable);
  const comptesParNumero = new Map(lignesComptes.map((cc) => [cc.numero, cc]));
  const lignesPersonnes = await db.select().from(personnesTable);

  const maintenant = new Date();
  const resultats = lignesPersonnes.map((p) => {
    const compte = comptesParNumero.get(p.compteNumero);
    let age: number | null = null;
    if (p.dateNaissance) {
      const n = new Date(p.dateNaissance);
      age = maintenant.getUTCFullYear() - n.getUTCFullYear();
      if (maintenant.getUTCMonth() < n.getUTCMonth() || (maintenant.getUTCMonth() === n.getUTCMonth() && maintenant.getUTCDate() < n.getUTCDate())) {
        age--;
      }
    }
    const tranche = age === null ? null : age < 18 ? "Moins de 18 ans" : age < 65 ? "18 à 64 ans" : "65 ans et plus";
    const statutPersonne = p.dateDeces ? "Décédé" : compte?.statut ?? "Inconnu";

    return {
      compteNumero: p.compteNumero,
      role: p.role,
      nom: p.nom,
      prenom: p.prenom,
      sexe: p.sexe,
      age,
      trancheAge: tranche,
      pays: p.pays,
      dateDeces: p.dateDeces,
      obsequesRapatriement: p.obsequesRapatriement,
      statut: statutPersonne,
      formuleCompte: compte?.formule ?? null,
      telephone: compte?.telephone ?? null,
      telephone2: compte?.telephone2 ?? null,
      telephone3: compte?.telephone3 ?? null,
      telephone4: compte?.telephone4 ?? null,
    };
  });

  return c.json({ resultats });
});

exportsRouter.get("/rapport-retards", exigerRole("Administrateur", "Tresorier", "Comptable"), async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const peutVoirContacts = utilisateur.role !== "Comptable";

  const db = createDb(c.env.DB);
  const lignesComptes = await db.select().from(comptesTable);
  const lignesPaiements = await db.select().from(paiementsTable);
  const { params, jourLimite } = await chargerParametresTarifs(c.env.DB);
  const maintenant = new Date();
  const moisRef = moisReference(maintenant, jourLimite);

  const paiementsParCompte = new Map<number, Paiement[]>();
  for (const p of lignesPaiements) {
    const liste = paiementsParCompte.get(p.compteNumero) ?? [];
    liste.push(versPaiement(p));
    paiementsParCompte.set(p.compteNumero, liste);
  }

  const enRetard: Array<Record<string, unknown>> = [];
  const closAvecSolde: Array<Record<string, unknown>> = [];
  const avances: Array<Record<string, unknown>> = [];

  for (const ligne of lignesComptes) {
    const compte = versCompte(ligne);
    const mesPaiements = paiementsParCompte.get(compte.numero) ?? [];
    const detail = calculerDetailCompte(compte, mesPaiements, params, maintenant, jourLimite);

    if (compte.statut === "Actif") {
      const avance = Math.max(0, detail.paye - detail.du);
      if (avance > 0) {
        avances.push({
          numero: ligne.numero,
          nomPayeur: ligne.nomPayeur,
          prenomsPayeur: ligne.prenomsPayeur,
          avance,
        });
      }
      if (detail.statut !== "retard") continue;
      const dernierPaye = mesPaiements
        .filter((p) => p.type === "Cotisation" && p.statut === "valide" && p.moisConcerne)
        .map((p) => p.moisConcerne!)
        .sort()
        .at(-1);
      enRetard.push({
        numero: ligne.numero,
        nomPayeur: ligne.nomPayeur,
        prenomsPayeur: ligne.prenomsPayeur,
        niveau: detail.niveau,
        moisRetard: detail.moisRetard,
        dernierMoisRegle: dernierPaye ?? null,
        resteTotal: detail.resteTotal,
        telephone: masquerTelephone(ligne.telephone ?? ligne.telephone2 ?? ligne.telephone3 ?? ligne.telephone4, peutVoirContacts),
        derniereRelance: null,
      });
    } else if (detail.resteTotal > 0) {
      closAvecSolde.push({
        numero: ligne.numero,
        nomPayeur: ligne.nomPayeur,
        prenomsPayeur: ligne.prenomsPayeur,
        statut: ligne.statut,
        solde: detail.resteTotal,
      });
    }
  }

  enRetard.sort((a, b) => (b.moisRetard as number) - (a.moisRetard as number) || (b.resteTotal as number) - (a.resteTotal as number));
  avances.sort((a, b) => (b.avance as number) - (a.avance as number));

  return c.json({ moisRef, enRetard, closAvecSolde, avances });
});

exportsRouter.get("/comptable/paiements-annules", exigerRole("Administrateur", "Tresorier", "Comptable"), async (c) => {
  const db = createDb(c.env.DB);
  const lignes = await db
    .select({
      id: paiementsTable.id,
      compteNumero: paiementsTable.compteNumero,
      nomPayeur: comptesTable.nomPayeur,
      prenomsPayeur: comptesTable.prenomsPayeur,
      type: paiementsTable.type,
      moisConcerne: paiementsTable.moisConcerne,
      montant: paiementsTable.montant,
      mode: paiementsTable.mode,
      motifAnnulation: paiementsTable.motifAnnulation,
      creeLe: paiementsTable.creeLe,
    })
    .from(paiementsTable)
    .innerJoin(comptesTable, eq(paiementsTable.compteNumero, comptesTable.numero))
    .where(eq(paiementsTable.statut, "annule"))
    .orderBy(desc(paiementsTable.creeLe));

  const recusLignes = await db.select().from(recusTable);
  const recuOriginePourPaiement = new Map(recusLignes.filter((r) => r.type === "Recu").map((r) => [r.paiementId, r.id]));
  const avoirNumeroParRecuOrigine = new Map(
    recusLignes.filter((r) => r.type === "Avoir" && r.recuOrigineId !== null).map((r) => [r.recuOrigineId as number, r.numero])
  );

  const resultats = lignes.map((l) => {
    const recuOrigineId = recuOriginePourPaiement.get(l.id);
    const avoirNumero = recuOrigineId !== undefined ? avoirNumeroParRecuOrigine.get(recuOrigineId) ?? null : null;
    return { ...l, avoirNumero };
  });

  return c.json({ resultats });
});

exportsRouter.get("/comptable/journal-encaissements", exigerRole("Administrateur", "Tresorier", "Comptable"), async (c) => {
  const db = createDb(c.env.DB);
  const lignes = await db
    .select({
      id: paiementsTable.id,
      compteNumero: paiementsTable.compteNumero,
      nomPayeur: comptesTable.nomPayeur,
      prenomsPayeur: comptesTable.prenomsPayeur,
      type: paiementsTable.type,
      moisConcerne: paiementsTable.moisConcerne,
      mode: paiementsTable.mode,
      montant: paiementsTable.montant,
      origine: paiementsTable.origine,
      statut: paiementsTable.statut,
      datePaiement: paiementsTable.datePaiement,
      creeLe: paiementsTable.creeLe,
    })
    .from(paiementsTable)
    .innerJoin(comptesTable, eq(paiementsTable.compteNumero, comptesTable.numero))
    .where(eq(paiementsTable.statut, "valide"))
    .orderBy(desc(paiementsTable.creeLe));

  return c.json({ resultats: lignes });
});

exportsRouter.get("/comptable/synthese", exigerRole("Administrateur", "Tresorier", "Comptable"), async (c) => {
  const db = createDb(c.env.DB);
  const lignes = await db.select().from(paiementsTable).where(eq(paiementsTable.statut, "valide"));

  const parCle = new Map<string, { mois: string; type: string; mode: string; montant: number; nombre: number }>();
  for (const p of lignes) {
    const mois = p.moisConcerne?.slice(0, 7) ?? p.creeLe.slice(0, 7);
    const cle = `${mois}|${p.type}|${p.mode}`;
    const existant = parCle.get(cle) ?? { mois, type: p.type, mode: p.mode, montant: 0, nombre: 0 };
    existant.montant += p.montant;
    existant.nombre += 1;
    parCle.set(cle, existant);
  }

  return c.json({ resultats: [...parCle.values()].sort((a, b) => a.mois.localeCompare(b.mois)) });
});

exportsRouter.get("/comptable/situation-comptes", exigerRole("Administrateur", "Tresorier", "Comptable"), async (c) => {
  const db = createDb(c.env.DB);
  const lignesComptes = await db.select().from(comptesTable);
  const lignesPaiements = await db.select().from(paiementsTable);
  const { params, jourLimite } = await chargerParametresTarifs(c.env.DB);
  const maintenant = new Date();

  const paiementsParCompte = new Map<number, Paiement[]>();
  for (const p of lignesPaiements) {
    const liste = paiementsParCompte.get(p.compteNumero) ?? [];
    liste.push(versPaiement(p));
    paiementsParCompte.set(p.compteNumero, liste);
  }

  const resultats = lignesComptes.map((ligne) => {
    const compte = versCompte(ligne);
    const detail = calculerDetailCompte(compte, paiementsParCompte.get(compte.numero) ?? [], params, maintenant, jourLimite);
    return {
      numero: ligne.numero,
      nomPayeur: ligne.nomPayeur,
      prenomsPayeur: ligne.prenomsPayeur,
      statut: ligne.statut,
      du: detail.du,
      paye: detail.paye,
      resteCotisations: detail.resteCotisations,
      resteAdhesion: detail.resteAdhesion,
      resteTotal: detail.resteTotal,
    };
  });

  return c.json({ resultats });
});

exportsRouter.get("/comptable/situation-caisse", exigerRole("Administrateur", "Tresorier", "Comptable"), async (c) => {
  const db = createDb(c.env.DB);
  const resultats = await db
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
    .where(and(eq(paiementsTable.mode, "Especes"), eq(paiementsTable.statut, "valide"), isNull(paiementsTable.remiseId)));

  return c.json({ resultats, total: resultats.reduce((s, l) => s + l.montant, 0) });
});

exportsRouter.get("/comptable/remises-banque", exigerRole("Administrateur", "Tresorier", "Comptable"), async (c) => {
  const db = createDb(c.env.DB);
  const resultats = await db.select().from(remisesBanque).orderBy(desc(remisesBanque.date));
  return c.json({ resultats });
});

export default exportsRouter;
