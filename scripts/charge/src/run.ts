/**
 * Test de charge (jalon M10, section 10) : génère un jeu simulé de 5 000
 * comptes et 500 000 paiements dans une base SQLite ISOLÉE (ce fichier), jamais
 * dans les données réelles, puis mesure le temps des opérations qui dominent
 * le coût des écrans principaux en réutilisant les mêmes règles métier pures
 * (@asofaso/core) que l'application. Les résultats sont écrits dans un fichier
 * SQL à appliquer manuellement sur la vraie base, à la manière de
 * scripts/import — jamais exécutés automatiquement contre les données réelles.
 */
import Database from "better-sqlite3";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  adhesionPayee,
  cotisationsDues,
  cotisationsPayees,
  moisAPayer,
  moisReference,
  niveauRelance,
  resteAdhesion,
  resteCotisations,
  statutPaiementCompte,
  tarifDuCompte,
  type Compte,
  type Paiement,
  type ParametresTarifs,
} from "@asofaso/core";

const ICI = dirname(fileURLToPath(import.meta.url));
const RACINE = join(ICI, "..", "..", "..");
const CHEMIN_DB = join(ICI, "..", "charge.sqlite3");
const DOSSIER_MIGRATIONS = join(RACINE, "packages", "db", "migrations");
const NB_COMPTES = 5000;
const PAIEMENTS_PAR_COMPTE = 100;
const NB_PAIEMENTS = NB_COMPTES * PAIEMENTS_PAR_COMPTE;

const PARAMS: ParametresTarifs = {
  tarifFamille: 1000,
  tarifIndividuel: 1000,
  debutSuivi: "2017-01-01",
  seuils: { niveau1: 1, niveau2: 2, niveau3: 4, niveau4: 6 },
};
const JOUR_LIMITE = 10;
const MAINTENANT = new Date("2026-12-05T00:00:00Z");

// Générateur déterministe (mulberry32) : un jeu simulé reproductible, pas de
// dépendance externe pour un script à usage ponctuel.
function creerAleatoire(graine: number) {
  let a = graine;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function percentile(valeurs: number[], p: number): number {
  const triees = [...valeurs].sort((a, b) => a - b);
  const index = Math.min(triees.length - 1, Math.floor((p / 100) * triees.length));
  return triees[index]!;
}

function msLisible(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(1)} s`;
}

function appliquerMigrations(db: Database.Database) {
  const fichiers = readdirSync(DOSSIER_MIGRATIONS)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const fichier of fichiers) {
    const contenu = readFileSync(join(DOSSIER_MIGRATIONS, fichier), "utf8");
    db.exec(contenu);
  }
  console.log(`Schéma appliqué (${fichiers.length} migrations) sur ${CHEMIN_DB}`);
}

function genererEtInserer(db: Database.Database, alea: () => number): number {
  const MODES = ["Especes", "Virement", "Wero", "Cheque", "Carte"] as const;

  const insererCompte = db.prepare(
    `INSERT INTO comptes (numero, nom_payeur, prenoms_payeur, formule, statut, debut_cotisation, fin_cotisation, frais_adhesion_dus, consentement_service, consentement_annonces, cree_le)
     VALUES (@numero, @nomPayeur, @prenomsPayeur, @formule, @statut, @debutCotisation, @finCotisation, @fraisAdhesionDus, 1, 0, @creeLe)`
  );
  const insererPersonne = db.prepare(
    `INSERT INTO personnes (compte_numero, role, nom, prenom)
     VALUES (@compteNumero, @role, @nom, @prenom)`
  );
  const insererPaiement = db.prepare(
    `INSERT INTO paiements (compte_numero, date_paiement, type, mois_concerne, montant, mode, origine, statut, cree_le)
     VALUES (@compteNumero, @datePaiement, 'Cotisation', @moisConcerne, @montant, @mode, 'import', 'valide', @creeLe)`
  );

  const creeLe = MAINTENANT.toISOString();
  const debutInsertion = performance.now();

  const transaction = db.transaction(() => {
    for (let i = 0; i < NB_COMPTES; i++) {
      const numero = 500000 + i;
      const formule = i % 3 === 0 ? "Famille" : "Individuel";
      const anneeDebut = 2017 + Math.floor(alea() * 7);
      const debutCotisation = `${anneeDebut}-01-01`;

      insererCompte.run({
        numero,
        nomPayeur: "COMPTE",
        prenomsPayeur: `Simulation ${i}`,
        formule,
        statut: "Actif",
        debutCotisation,
        finCotisation: null,
        fraisAdhesionDus: 12000,
        creeLe,
      });

      insererPersonne.run({ compteNumero: numero, role: "Titulaire", nom: "COMPTE", prenom: `Simulation ${i}` });
      if (formule === "Famille") {
        const nbCharges = 1 + Math.floor(alea() * 3);
        for (let j = 0; j < nbCharges; j++) {
          insererPersonne.run({ compteNumero: numero, role: "Personne à charge", nom: "COMPTE", prenom: `Dépendant ${i}-${j}` });
        }
      }

      const moisDepart = `${debutCotisation.slice(0, 7)}-01`;
      const mois = moisAPayer(moisDepart, PAIEMENTS_PAR_COMPTE);
      for (let k = 0; k < mois.length; k++) {
        insererPaiement.run({
          compteNumero: numero,
          datePaiement: mois[k],
          moisConcerne: mois[k],
          montant: 1000,
          mode: MODES[k % MODES.length],
          creeLe,
        });
      }
    }
  });

  transaction();
  return performance.now() - debutInsertion;
}

function chargerTout(db: Database.Database): { comptes: Compte[]; paiements: Paiement[] } {
  const lignesComptes = db.prepare(`SELECT * FROM comptes`).all() as any[];
  const lignesPaiements = db.prepare(`SELECT * FROM paiements`).all() as any[];
  const comptes: Compte[] = lignesComptes.map((c) => ({
    numero: c.numero,
    formule: c.formule,
    statut: c.statut,
    debutCotisation: c.debut_cotisation,
    finCotisation: c.fin_cotisation,
    fraisAdhesionDus: c.frais_adhesion_dus,
  }));
  const paiements: Paiement[] = lignesPaiements.map((p) => ({
    compteNumero: p.compte_numero,
    type: p.type,
    moisConcerne: p.mois_concerne,
    montant: p.montant,
    statut: p.statut,
  }));
  return { comptes, paiements };
}

function indicateursAgreges(comptes: Compte[], paiements: Paiement[]) {
  const moisRef = moisReference(MAINTENANT, JOUR_LIMITE);
  const paiementsParCompte = new Map<number, Paiement[]>();
  for (const p of paiements) {
    const liste = paiementsParCompte.get(p.compteNumero) ?? [];
    liste.push(p);
    paiementsParCompte.set(p.compteNumero, liste);
  }
  let aJour = 0;
  let enRetard = 0;
  for (const c of comptes) {
    const mesPaiements = paiementsParCompte.get(c.numero) ?? [];
    const resultat = statutPaiementCompte(c, mesPaiements, PARAMS, moisRef);
    const resteAdh = resteAdhesion(c.fraisAdhesionDus, adhesionPayee(mesPaiements, c.numero));
    if (resultat.statut === "a_jour" || resultat.statut === "a_jour_avance") aJour++;
    if (resultat.statut === "retard") enRetard++;
    niveauRelance(c, resultat.moisRetard, resteAdh, PARAMS.seuils);
  }
  return { aJour, enRetard };
}

function mesurer(nom: string, seuil: string, seuilMs: number, repetitions: number, fn: () => void) {
  const temps: number[] = [];
  for (let i = 0; i < repetitions; i++) {
    const debut = performance.now();
    fn();
    temps.push(performance.now() - debut);
  }
  return { nom, seuil, seuilMs, p50: percentile(temps, 50), p95: percentile(temps, 95) };
}

async function main() {
  if (existsSync(CHEMIN_DB)) rmSync(CHEMIN_DB);
  const db = new Database(CHEMIN_DB);
  db.pragma("journal_mode = WAL");
  appliquerMigrations(db);

  const alea = creerAleatoire(42);
  console.log(`Génération de ${NB_COMPTES} comptes et ${NB_PAIEMENTS} paiements…`);
  const dureeGeneration = genererEtInserer(db, alea);
  console.log(`Jeu généré en ${msLisible(dureeGeneration)}.`);

  const resultats: Array<{ nom: string; seuil: string; seuilMs: number; p50: number; p95: number }> = [];

  resultats.push(
    mesurer("Indicateurs agrégés (tableau de bord / rapport des retards)", "< 2 s", 2000, 7, () => {
      const { comptes: c, paiements: p } = chargerTout(db);
      indicateursAgreges(c, p);
    })
  );

  const stmtRecherche = db.prepare(`SELECT * FROM comptes WHERE nom_payeur LIKE ? OR numero = ? LIMIT 25`);
  resultats.push(
    mesurer("Liste des comptes (recherche)", "< 1 s", 1000, 20, () => {
      const terme = `%${Math.floor(alea() * 1000)}%`;
      stmtRecherche.all(terme, 500000 + Math.floor(alea() * NB_COMPTES));
    })
  );

  const stmtCompte = db.prepare(`SELECT * FROM comptes WHERE numero = ?`);
  const stmtPaiementsCompte = db.prepare(`SELECT * FROM paiements WHERE compte_numero = ?`);
  resultats.push(
    mesurer("Fiche compte", "< 1 s", 1000, 30, () => {
      const numero = 500000 + Math.floor(alea() * NB_COMPTES);
      const ligneCompte = stmtCompte.get(numero) as any;
      const compte: Compte = {
        numero: ligneCompte.numero,
        formule: ligneCompte.formule,
        statut: ligneCompte.statut,
        debutCotisation: ligneCompte.debut_cotisation,
        finCotisation: ligneCompte.fin_cotisation,
        fraisAdhesionDus: ligneCompte.frais_adhesion_dus,
      };
      const lignesPaiements = stmtPaiementsCompte.all(numero) as any[];
      const mesPaiements: Paiement[] = lignesPaiements.map((p) => ({
        compteNumero: p.compte_numero,
        type: p.type,
        moisConcerne: p.mois_concerne,
        montant: p.montant,
        statut: p.statut,
      }));
      const moisRef = moisReference(MAINTENANT, JOUR_LIMITE);
      const du = cotisationsDues(compte, PARAMS, moisRef);
      const paye = cotisationsPayees(mesPaiements, compte.numero);
      resteCotisations(du, paye);
      tarifDuCompte(compte, PARAMS);
    })
  );

  resultats.push(
    mesurer("Export brut (paiements, lecture complète)", "< 5 s", 5000, 5, () => {
      db.prepare(`SELECT * FROM paiements`).all();
    })
  );

  const rapport = {
    dateExecution: new Date().toISOString(),
    nbComptes: NB_COMPTES,
    nbPaiements: NB_PAIEMENTS,
    generationJeu: {
      nom: "Génération du jeu (équivalent d'un import complet)",
      seuil: "< 2 min",
      seuilMs: 120000,
      dureeMs: dureeGeneration,
    },
    ecrans: resultats,
    note:
      "Mesuré sur un jeu simulé dans une base SQLite isolée (scripts/charge/charge.sqlite3), jamais sur les données réelles. " +
      "N'inclut pas la latence réseau Workers/D1 réelle, qui s'ajoute en production.",
  };

  console.log("\n=== Résultats ===");
  console.log(`Génération du jeu : ${msLisible(dureeGeneration)} (seuil < 2 min)`);
  for (const r of resultats) {
    console.log(`${r.nom} — p50 ${msLisible(r.p50)}, p95 ${msLisible(r.p95)} (seuil ${r.seuil})`);
  }

  const cheminRapport = join(ICI, "..", "dernier-rapport.json");
  writeFileSync(cheminRapport, JSON.stringify(rapport, null, 2), "utf8");
  console.log(`\nRapport écrit : ${cheminRapport}`);

  const json = JSON.stringify(rapport).replace(/'/g, "''");
  const cheminSql = join(RACINE, "packages", "db", "diagnostic.generated.sql");
  const sql = `INSERT INTO diagnostics_rapports (nb_comptes, nb_paiements, resultats_json, cree_le) VALUES (${NB_COMPTES}, ${NB_PAIEMENTS}, '${json}', '${rapport.dateExecution}');\n`;
  writeFileSync(cheminSql, sql, "utf8");
  console.log(`Fichier SQL généré : ${cheminSql}`);
  console.log("Pour l'appliquer sur la base locale réelle (jamais automatique) :");
  console.log("  wrangler d1 execute asofaso-db --local --file=packages/db/diagnostic.generated.sql");

  db.close();
}

main();
