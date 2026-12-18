import { Hono } from "hono";
import { comptes as comptesTable, createDb, paiements as paiementsTable, recus as recusTable } from "@asofaso/db";
import { and, eq } from "drizzle-orm";
import type { Compte, Paiement } from "@asofaso/core";
import { exigerRole } from "../middleware/roles";
import { chargerParametresTarifs } from "../lib/parametresTarifs";
import { calculerDetailCompte } from "../lib/detailCompte";
import { genererRecuAnnuelPourCompte } from "../lib/recus";
import { consignerAudit } from "../lib/audit";
import type { Env, Variables } from "../types";

const recusAnnuelsRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// Même matrice de droits que le domaine "Reçus" (section 3) : Administrateur et
// Trésorier génèrent, Secrétaire/Comptable/Lecture seule consultent seulement.
recusAnnuelsRouter.use("*", exigerRole("Administrateur", "Tresorier", "Secretaire", "Comptable", "LectureSeule"));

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

/** À jour "à la date de référence" : aujourd'hui pour l'année en cours, fin d'année pour une année passée. */
function dateReferencePourAnnee(annee: number): Date {
  const finAnnee = new Date(Date.UTC(annee, 11, 31, 23, 59, 59));
  const maintenant = new Date();
  return maintenant < finAnnee ? maintenant : finAnnee;
}

// Un compte clos/abandonné/exclu sans solde dû est considéré "à jour" par
// `statutPaiementCompte` (plus rien à payer) — exact au sens comptable, mais
// trompeur ici : un compte qui n'est plus Actif n'est jamais "à jour" au sens
// cotisation en cours, et ne doit jamais entrer dans l'envoi groupé automatique.
function estAJour(statutCompte: string, statutPaiement: string): boolean {
  return statutCompte === "Actif" && (statutPaiement === "a_jour" || statutPaiement === "a_jour_avance");
}

async function construireLignes(c: { env: Env }, annee: number) {
  const db = createDb(c.env.DB);
  const lignesComptes = await db.select().from(comptesTable);
  const lignesPaiements = await db.select().from(paiementsTable);
  const { params, jourLimite } = await chargerParametresTarifs(c.env.DB);
  const dateReference = dateReferencePourAnnee(annee);

  const paiementsParCompte = new Map<number, typeof lignesPaiements>();
  for (const p of lignesPaiements) {
    const liste = paiementsParCompte.get(p.compteNumero) ?? [];
    liste.push(p);
    paiementsParCompte.set(p.compteNumero, liste);
  }

  const recusAnnuelsExistants = await db.select().from(recusTable).where(and(eq(recusTable.type, "RecuAnnuel"), eq(recusTable.annee, annee)));
  const recuParCompte = new Map(recusAnnuelsExistants.map((r) => [r.compteNumero, r]));

  return lignesComptes.map((ligne) => {
    const compte = versCompte(ligne);
    const mesPaiements = paiementsParCompte.get(compte.numero) ?? [];
    const detail = calculerDetailCompte(compte, mesPaiements.map(versPaiement), params, dateReference, jourLimite);

    const paiementsAnnee = mesPaiements.filter(
      (p) => p.type === "Cotisation" && p.statut === "valide" && p.moisConcerne?.slice(0, 4) === String(annee)
    );
    const montantAnnee = paiementsAnnee.reduce((s, p) => s + p.montant, 0);
    const recuAnnuel = recuParCompte.get(compte.numero) ?? null;

    return {
      numero: compte.numero,
      nomPayeur: ligne.nomPayeur,
      prenomsPayeur: ligne.prenomsPayeur,
      statutCompte: compte.statut,
      statut: detail.statut,
      statutLabel: detail.statutLabel,
      aJour: estAJour(compte.statut, detail.statut),
      nbMoisPayesAnnee: paiementsAnnee.length,
      montantAnnee,
      recuAnnuel: recuAnnuel ? { id: recuAnnuel.id, numero: recuAnnuel.numero, montant: recuAnnuel.montant, genereLe: recuAnnuel.genereLe } : null,
    };
  });
}

recusAnnuelsRouter.get("/", async (c) => {
  const annee = Number(c.req.query("annee") ?? new Date().getFullYear());
  const recherche = (c.req.query("recherche") ?? "").trim().toLowerCase();
  const statutFiltre = c.req.query("statut") ?? "tous";

  let resultats = await construireLignes(c, annee);

  if (recherche) {
    resultats = resultats.filter(
      (r) => String(r.numero).includes(recherche) || r.nomPayeur.toLowerCase().includes(recherche) || r.prenomsPayeur.toLowerCase().includes(recherche)
    );
  }
  if (statutFiltre === "a_jour") resultats = resultats.filter((r) => r.aJour);
  if (statutFiltre === "retard") resultats = resultats.filter((r) => !r.aJour);
  if (statutFiltre === "non_genere") resultats = resultats.filter((r) => !r.recuAnnuel);

  return c.json({ annee, total: resultats.length, resultats });
});

recusAnnuelsRouter.post("/generer", exigerRole("Administrateur", "Tresorier"), async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req
    .json<{ annee?: number; compteNumeros?: number[]; tousAJour?: boolean }>()
    .catch(() => ({}) as { annee?: number; compteNumeros?: number[]; tousAJour?: boolean });

  const annee = body.annee ?? new Date().getFullYear();
  const db = createDb(c.env.DB);

  let cibles: number[];
  if (body.tousAJour) {
    const lignes = await construireLignes(c, annee);
    cibles = lignes.filter((l) => l.aJour && !l.recuAnnuel).map((l) => l.numero);
  } else {
    cibles = Array.isArray(body.compteNumeros) ? body.compteNumeros : [];
  }
  if (cibles.length === 0) return c.json({ genere: 0, dejaExistants: 0, numeros: [] as string[] });

  let genere = 0;
  let dejaExistants = 0;
  const numeros: string[] = [];
  for (const compteNumero of cibles) {
    const resultat = await genererRecuAnnuelPourCompte(c.env, db, compteNumero, annee, utilisateur.id);
    if (resultat.cree) {
      genere++;
      numeros.push(resultat.numero);
    } else {
      dejaExistants++;
    }
  }

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "recus_annuels.generer",
    details: { annee, cibles: cibles.length, genere, dejaExistants, tousAJour: !!body.tousAJour },
  });

  return c.json({ genere, dejaExistants, numeros });
});

export default recusAnnuelsRouter;
