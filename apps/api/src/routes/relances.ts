import { Hono } from "hono";
import { comptes as comptesTable, createDb, paiements as paiementsTable, parametresAssociation, relances as relancesTable } from "@asofaso/db";
import { aRelancer, niveauRelance, resteAdhesion, adhesionPayee } from "@asofaso/core";
import type { Compte, Paiement } from "@asofaso/core";
import { desc, eq } from "drizzle-orm";
import { exigerRole } from "../middleware/roles";
import { chargerParametresTarifs } from "../lib/parametresTarifs";
import { calculerDetailCompte } from "../lib/detailCompte";
import { construireMessage } from "../lib/relanceMessage";
import { consignerAudit } from "../lib/audit";
import type { Env, Variables } from "../types";

const relancesRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// Matrice des droits : Relances = Administrateur et Trésorier (E), Secrétaire et
// Lecture seule (L). Le Comptable n'a aucun accès à ce domaine.
relancesRouter.use("*", exigerRole("Administrateur", "Tresorier", "Secretaire", "LectureSeule"));

const MODELES_PAR_NIVEAU: Record<number, keyof typeof parametresAssociation.$inferSelect> = {
  1: "modeleRelanceNiveau1",
  2: "modeleRelanceNiveau2",
  3: "modeleRelanceNiveau3",
  4: "modeleRelanceNiveau4",
};

relancesRouter.get("/a-faire", async (c) => {
  const db = createDb(c.env.DB);
  const comptesActifs = (await db.select().from(comptesTable)).filter((cc) => cc.statut === "Actif");
  const lignesPaiements = await db.select().from(paiementsTable);
  const lignesRelances = await db.select().from(relancesTable).orderBy(desc(relancesTable.date));
  const param = (await db.select().from(parametresAssociation).where(eq(parametresAssociation.id, 1)).limit(1))[0];
  const { params, jourLimite } = await chargerParametresTarifs(c.env.DB);
  const maintenant = new Date();

  const paiementsParCompte = new Map<number, Paiement[]>();
  for (const p of lignesPaiements) {
    const liste = paiementsParCompte.get(p.compteNumero) ?? [];
    liste.push({ compteNumero: p.compteNumero, type: p.type as Paiement["type"], moisConcerne: p.moisConcerne, montant: p.montant, statut: p.statut });
    paiementsParCompte.set(p.compteNumero, liste);
  }
  const derniereRelanceParCompte = new Map<number, Date>();
  for (const r of lignesRelances) {
    if (!derniereRelanceParCompte.has(r.compteNumero)) derniereRelanceParCompte.set(r.compteNumero, new Date(r.date));
  }

  const resultats = [];
  for (const ligne of comptesActifs) {
    const compte: Compte = {
      numero: ligne.numero,
      formule: ligne.formule,
      statut: ligne.statut,
      debutCotisation: ligne.debutCotisation,
      finCotisation: ligne.finCotisation,
      fraisAdhesionDus: ligne.fraisAdhesionDus,
    };
    const mesPaiements = paiementsParCompte.get(compte.numero) ?? [];
    const detail = calculerDetailCompte(compte, mesPaiements, params, maintenant, jourLimite);
    const resteAdh = resteAdhesion(compte.fraisAdhesionDus, adhesionPayee(mesPaiements, compte.numero));
    const niveau = niveauRelance(compte, detail.moisRetard, resteAdh, params.seuils);
    if (niveau === 0) continue;

    const derniereRelance = derniereRelanceParCompte.get(compte.numero) ?? null;
    if (!aRelancer(niveau, derniereRelance, param?.delaiMinRelanceJours ?? 14, maintenant)) continue;

    const dernierPaye = mesPaiements
      .filter((p) => p.type === "Cotisation" && p.statut === "valide" && p.moisConcerne)
      .map((p) => p.moisConcerne!)
      .sort()
      .at(-1);

    const modeleCle = MODELES_PAR_NIVEAU[Math.min(4, niveau)]!;
    const modele = (param?.[modeleCle] as string | null) ?? "Bonjour {PRENOM}, votre cotisation {ASSO} présente un retard de {TOTAL}.";

    const message = construireMessage(modele, {
      prenom: ligne.prenomsPayeur,
      nom: ligne.nomPayeur,
      nomAssociation: param?.nomAssociation ?? "ASOFASO",
      moisRetard: detail.moisRetard,
      resteTotal: detail.resteTotal,
      dernierMoisRegle: dernierPaye ?? null,
      numeroCompte: ligne.numero,
      iban: param?.iban ?? null,
      numeroWero: param?.numeroWero ?? null,
    });

    resultats.push({
      numero: ligne.numero,
      nomPayeur: ligne.nomPayeur,
      prenomsPayeur: ligne.prenomsPayeur,
      niveau,
      resteTotal: detail.resteTotal,
      canalPrefere: ligne.canalPrefere,
      telephone: ligne.telephone ?? ligne.telephone2 ?? ligne.telephone3 ?? ligne.telephone4,
      email: ligne.email,
      message,
      derniereRelance: derniereRelance?.toISOString() ?? null,
    });
  }

  resultats.sort((a, b) => b.niveau - a.niveau || b.resteTotal - a.resteTotal);
  return c.json({ resultats });
});

relancesRouter.post("/", exigerRole("Administrateur", "Tresorier"), async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req
    .json<{ compteNumero?: number; niveau?: number; canal?: string; message?: string; resultat?: string; commentaire?: string }>()
    .catch(() => ({}) as Record<string, never>);

  const CANAUX = ["WhatsApp", "E-mail", "SMS", "Telephone"] as const;
  const RESULTATS = ["envoye", "echec", "repondu"] as const;
  if (!body.compteNumero || !body.niveau || !CANAUX.includes(body.canal as (typeof CANAUX)[number]) || !RESULTATS.includes(body.resultat as (typeof RESULTATS)[number]) || !body.message) {
    return c.json({ erreur: "Compte, niveau, canal, résultat et message sont requis." }, 400);
  }

  const db = createDb(c.env.DB);
  const compte = (await db.select().from(comptesTable).where(eq(comptesTable.numero, body.compteNumero)).limit(1))[0];
  if (!compte) return c.json({ erreur: "Compte introuvable." }, 404);
  if (compte.statut !== "Actif") return c.json({ erreur: "Un compte non actif ne peut pas être relancé." }, 400);

  const maintenant = new Date().toISOString();
  await db.insert(relancesTable).values({
    date: maintenant,
    compteNumero: body.compteNumero,
    niveau: body.niveau,
    canal: body.canal as (typeof CANAUX)[number],
    message: body.message,
    resultat: body.resultat as (typeof RESULTATS)[number],
    commentaire: body.commentaire ?? null,
    creePar: utilisateur.id,
    creeLe: maintenant,
  });

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "relance.consigner",
    cible: `compte:${body.compteNumero}`,
    details: { niveau: body.niveau, canal: body.canal, resultat: body.resultat },
  });

  return c.json({ ok: true }, 201);
});

relancesRouter.get("/journal", async (c) => {
  const compteQuery = c.req.query("compte");
  const db = createDb(c.env.DB);
  let lignes = await db
    .select({
      id: relancesTable.id,
      date: relancesTable.date,
      compteNumero: relancesTable.compteNumero,
      nomPayeur: comptesTable.nomPayeur,
      prenomsPayeur: comptesTable.prenomsPayeur,
      niveau: relancesTable.niveau,
      canal: relancesTable.canal,
      resultat: relancesTable.resultat,
      commentaire: relancesTable.commentaire,
    })
    .from(relancesTable)
    .innerJoin(comptesTable, eq(relancesTable.compteNumero, comptesTable.numero))
    .orderBy(desc(relancesTable.date));

  if (compteQuery) lignes = lignes.filter((l) => String(l.compteNumero) === compteQuery);

  return c.json({ resultats: lignes.slice(0, 2000) });
});

export default relancesRouter;
