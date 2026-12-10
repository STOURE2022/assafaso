import { Hono } from "hono";
import {
  comptes as comptesTable,
  createDb,
  paiements as paiementsTable,
  parametresAssociation,
  personnes as personnesTable,
  remisesBanque,
} from "@asofaso/db";
import { and, eq, isNotNull } from "drizzle-orm";
import type { Compte, Paiement } from "@asofaso/core";
import { exigerRole } from "../middleware/roles";
import { chargerParametresTarifs } from "../lib/parametresTarifs";
import { calculerIndicateurs, encaissementsAnnee } from "../lib/indicateurs";
import type { Env, Variables } from "../types";

const tableauDeBordRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

tableauDeBordRouter.use("*", exigerRole("Administrateur", "Tresorier", "Secretaire", "Comptable", "LectureSeule"));

function moisAvant(date: Date, n: number): Date {
  const d = new Date(date);
  d.setUTCMonth(d.getUTCMonth() - n);
  return d;
}

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

tableauDeBordRouter.get("/", async (c) => {
  const annee = Number(c.req.query("annee") ?? new Date().getUTCFullYear());

  const db = createDb(c.env.DB);
  const lignesComptes = await db.select().from(comptesTable);
  const lignesPaiements = await db.select().from(paiementsTable);
  const { params, jourLimite } = await chargerParametresTarifs(c.env.DB);

  const comptes: Compte[] = lignesComptes.map((cc) => ({
    numero: cc.numero,
    formule: cc.formule,
    statut: cc.statut,
    debutCotisation: cc.debutCotisation,
    finCotisation: cc.finCotisation,
    fraisAdhesionDus: cc.fraisAdhesionDus,
  }));
  const paiements: Paiement[] = lignesPaiements.map((p) => ({
    compteNumero: p.compteNumero,
    type: p.type as Paiement["type"],
    moisConcerne: p.moisConcerne,
    montant: p.montant,
    statut: p.statut,
  }));

  const maintenant = new Date();
  const indicateurs = calculerIndicateurs(comptes, paiements, params, maintenant, jourLimite);
  const indicateursMoisDernier = calculerIndicateurs(comptes, paiements, params, moisAvant(maintenant, 1), jourLimite);

  const encaissementsAnneeCourante = encaissementsAnnee(paiements, annee);
  const encaissementsAnneePrecedente = encaissementsAnnee(paiements, annee - 1);
  const totalAnneeCourante = encaissementsAnneeCourante.cotisation + encaissementsAnneeCourante.adhesion;
  const totalAnneePrecedente = encaissementsAnneePrecedente.cotisation + encaissementsAnneePrecedente.adhesion;

  // Encaissements par mois de l'année sélectionnée.
  const parMois = Array.from({ length: 12 }, (_, i) => {
    const mois = `${annee}-${String(i + 1).padStart(2, "0")}-01`;
    let cotisation = 0;
    let adhesion = 0;
    for (const p of paiements) {
      if (p.moisConcerne !== mois || p.statut !== "valide") continue;
      if (p.type === "Cotisation") cotisation += p.montant;
      if (p.type === "Adhesion") adhesion += p.montant;
    }
    return { mois: i + 1, cotisation, adhesion };
  });

  // Répartition par pays des comptes actifs (pays du titulaire). Normalisé à
  // l'affichage uniquement (accents incohérents dans les données source, ex.
  // "GUINEE-CONAKRY" / "GUINÉE-CONAKRY") — les enregistrements ne sont pas modifiés.
  const normaliserPays = (p: string) =>
    p.trim().toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

  const lignesPersonnes = await db.select().from(personnesTable).where(eq(personnesTable.role, "Titulaire"));
  const comptesActifsSet = new Set(comptes.filter((cc) => cc.statut === "Actif").map((cc) => cc.numero));
  const parPays = new Map<string, number>();
  for (const p of lignesPersonnes) {
    if (!comptesActifsSet.has(p.compteNumero) || !p.pays) continue;
    const cle = normaliserPays(p.pays);
    parPays.set(cle, (parPays.get(cle) ?? 0) + 1);
  }
  const repartitionPays = [...parPays.entries()]
    .map(([pays, nombre]) => ({ pays, nombre }))
    .sort((a, b) => b.nombre - a.nombre)
    .slice(0, 8);

  // Espèces non déposées depuis plus de N jours.
  const lignesEspeces = await db.select().from(paiementsTable).where(eq(paiementsTable.mode, "Especes"));
  const especesAttente = lignesEspeces.filter((p) => p.statut === "valide" && p.remiseId === null);
  const espacesAgees = especesAttente.filter((p) => {
    const jours = (maintenant.getTime() - new Date(p.creeLe).getTime()) / (1000 * 60 * 60 * 24);
    return jours > 15;
  });

  const remises = await db.select().from(remisesBanque).where(isNotNull(remisesBanque.ecartMotif));

  // Déclarations de paiement par le membre (section 5.6 bis) non traitées
  // depuis plus de N jours (paramètre `delaiAlerteDeclarationJours`).
  const ligneParametres = (await db.select().from(parametresAssociation).where(eq(parametresAssociation.id, 1)).limit(1))[0];
  const delaiAlerteDeclaration = ligneParametres?.delaiAlerteDeclarationJours ?? 3;
  const declarationsEnAttente = await db
    .select()
    .from(paiementsTable)
    .where(and(eq(paiementsTable.origine, "declare_membre"), eq(paiementsTable.statut, "en_attente_validation")));
  const declarationsAgees = declarationsEnAttente.filter((p) => {
    const jours = (maintenant.getTime() - new Date(p.creeLe).getTime()) / (1000 * 60 * 60 * 24);
    return jours > delaiAlerteDeclaration;
  });

  const todo = [
    { icone: "📞", label: "Comptes à relancer (retard ≥ 1 mois)", compte: indicateurs.enRetard, cle: "retard" },
    {
      icone: "📩",
      label: `Déclarations de paiement non traitées depuis plus de ${delaiAlerteDeclaration} jour(s)`,
      compte: declarationsAgees.length,
      cle: "declarations",
    },
    { icone: "💰", label: "Espèces non déposées depuis plus de 15 jours", compte: espacesAgees.length, cle: "especes" },
    { icone: "⚠", label: "Remises avec écart à vérifier", compte: remises.length, cle: "ecart" },
  ].filter((t) => t.compte > 0);

  function tendance(actuel: number, precedent: number, formatter: (n: number) => string, inverse = false): { texte: string; bonne: boolean } {
    const delta = actuel - precedent;
    if (delta === 0) return { texte: "= vs mois dernier", bonne: true };
    const bonne = inverse ? delta < 0 : delta > 0;
    return { texte: `${delta > 0 ? "↑" : "↓"} ${formatter(Math.abs(delta))} vs mois dernier`, bonne };
  }

  const tAJour = tendance(indicateurs.aJour, indicateursMoisDernier.aJour, (n) => String(n));
  const tReste = tendance(indicateurs.resteRecouvrable, indicateursMoisDernier.resteRecouvrable, euros, true);

  const kpis = [
    { label: "Comptes actifs", valeur: String(indicateurs.comptesActifs), tendance: "", bonne: true },
    { label: "À jour", valeur: String(indicateurs.aJour), tendance: tAJour.texte, bonne: tAJour.bonne },
    { label: "Reste à recouvrer", valeur: euros(indicateurs.resteRecouvrable), tendance: tReste.texte, bonne: tReste.bonne },
    {
      label: `Encaissements ${annee}`,
      valeur: euros(totalAnneeCourante),
      tendance: `${totalAnneeCourante >= totalAnneePrecedente ? "↑" : "↓"} ${euros(Math.abs(totalAnneeCourante - totalAnneePrecedente))} vs ${annee - 1}`,
      bonne: totalAnneeCourante >= totalAnneePrecedente,
    },
  ];

  return c.json({
    annee,
    derniereMiseAJour: maintenant.toISOString(),
    todo,
    kpis,
    encaissementsParMois: parMois,
    retardsParNiveau: indicateurs.parNiveau,
    repartitionPays,
    comptable: {
      encaissementsAnnee: { cotisation: encaissementsAnneeCourante.cotisation, adhesion: encaissementsAnneeCourante.adhesion },
      ecartsSignales: remises.length,
      comptesClosAvecSolde: indicateurs.comptesClosAvecSolde,
      remisesAvecEcart: remises.map((r) => ({ date: r.date, montant: r.montant, totalPaiements: r.totalPaiements, ecartMotif: r.ecartMotif })),
    },
  });
});

export default tableauDeBordRouter;
