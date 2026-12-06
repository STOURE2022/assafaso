import {
  adhesionPayee,
  moisReference,
  niveauRelance,
  resteAdhesion,
  resteTotal,
  statutPaiementCompte,
  tarifDuCompte,
  tropPercu,
  type Paiement,
  type ParametresTarifs,
} from "@asofaso/core";
import type { CompteFinal, PaiementFinal, PersonneFinale } from "./transformer";

const PARAMS: ParametresTarifs = {
  tarifFamille: 1000,
  tarifIndividuel: 1000,
  debutSuivi: "2024-01-01",
  seuils: { niveau1: 1, niveau2: 2, niveau3: 4, niveau4: 6 },
};

const DATE_REFERENCE = new Date("2026-12-04T00:00:00Z");
const JOUR_LIMITE = 10;

function ligne(label: string, obtenu: unknown, attendu: unknown) {
  const ok = JSON.stringify(obtenu) === JSON.stringify(attendu);
  console.log(`${ok ? "✓" : "✗"} ${label} — obtenu=${JSON.stringify(obtenu)} attendu=${JSON.stringify(attendu)}`);
  return ok;
}

export function validerContreReference(comptes: CompteFinal[], personnes: PersonneFinale[], paiements: PaiementFinal[]) {
  const moisRef = moisReference(DATE_REFERENCE, JOUR_LIMITE);
  console.log(`Mois de référence calculé : ${moisRef} (attendu 2026-11-01)\n`);

  const paiementsParCompte = new Map<number, Paiement[]>();
  for (const p of paiements) {
    const liste = paiementsParCompte.get(p.compteNumero) ?? [];
    liste.push({ compteNumero: p.compteNumero, type: p.type, moisConcerne: p.moisConcerne, montant: p.montant, statut: "valide" });
    paiementsParCompte.set(p.compteNumero, liste);
  }

  let aJour = 0;
  let enRetard = 0;
  const parNiveau = { 1: 0, 2: 0, 3: 0, 4: 0 };
  let resteRecouvrable = 0;
  const retards: Array<{ numero: number; mois: number; montant: number }> = [];
  const comptesClosAvecSolde: Array<{ numero: number; solde: number }> = [];
  const tropPercus: Array<{ numero: number; montant: number }> = [];

  for (const c of comptes) {
    const mesPaiements = paiementsParCompte.get(c.numero) ?? [];
    const resultat = statutPaiementCompte(c, mesPaiements, PARAMS, moisRef);
    const tarif = tarifDuCompte(c, PARAMS);
    const resteAdh = resteAdhesion(c.fraisAdhesionDus, adhesionPayee(mesPaiements, c.numero));

    if (c.statut === "Actif") {
      if (resultat.statut === "a_jour" || resultat.statut === "a_jour_avance") aJour++;
      if (resultat.statut === "retard") {
        enRetard++;
        const niveau = niveauRelance(c, resultat.moisRetard, resteAdh, PARAMS.seuils);
        if (niveau >= 1 && niveau <= 4) parNiveau[niveau as 1 | 2 | 3 | 4]++;
        retards.push({ numero: c.numero, mois: resultat.moisRetard, montant: resultat.moisRetard * tarif });
      }
      if (resultat.statut === "adhesion_a_regler") {
        const niveau = niveauRelance(c, 0, resteAdh, PARAMS.seuils);
        if (niveau >= 1 && niveau <= 4) parNiveau[niveau as 1 | 2 | 3 | 4]++;
      }
    } else {
      const solde = resteTotal(0, resteAdh); // cotisation déjà clôturée : seul le reste d'adhésion compte ici
      if (solde > 0) comptesClosAvecSolde.push({ numero: c.numero, solde });
      const tp = tropPercu(c, mesPaiements);
      if (tp > 0) tropPercus.push({ numero: c.numero, montant: tp });
    }
  }

  // Reste à recouvrer recalculé proprement (cotisation + adhésion, comptes actifs).
  resteRecouvrable = 0;
  for (const c of comptes) {
    if (c.statut !== "Actif") continue;
    const mesPaiements = paiementsParCompte.get(c.numero) ?? [];
    const tarif = tarifDuCompte(c, PARAMS);
    const resultat = statutPaiementCompte(c, mesPaiements, PARAMS, moisRef);
    const resteCot = resultat.statut === "retard" ? resultat.moisRetard * tarif : 0;
    const resteAdh = resteAdhesion(c.fraisAdhesionDus, adhesionPayee(mesPaiements, c.numero));
    resteRecouvrable += resteCot + resteAdh;
  }

  retards.sort((a, b) => b.mois - a.mois || b.montant - a.montant);

  let encaissementsCotisation2026 = 0;
  let encaissementsAdhesion2026 = 0;
  for (const p of paiements) {
    if (!p.moisConcerne?.startsWith("2026")) continue;
    if (p.type === "Cotisation") encaissementsCotisation2026 += p.montant;
    if (p.type === "Adhesion") encaissementsAdhesion2026 += p.montant;
  }

  const personnesDecedees = personnes.filter((p) => p.dateDeces).length;
  const comptesActifsSet = new Set(comptes.filter((c) => c.statut === "Actif").map((c) => c.numero));
  const personnesActives = personnes.filter((p) => !p.dateDeces && comptesActifsSet.has(p.compteNumero)).length;

  console.log("=== Comptes ===");
  ligne("Comptes actifs", comptesActifsSet.size, 75);
  ligne("À jour", aJour, 50);
  ligne("En retard", enRetard, 25);
  ligne("Retard niveau 1", parNiveau[1], 13);
  ligne("Retard niveau 2", parNiveau[2], 10);
  ligne("Retard niveau 3", parNiveau[3], 0);
  ligne("Retard niveau 4", parNiveau[4], 2);
  ligne("Reste à recouvrer (centimes)", resteRecouvrable, 77000);

  console.log("\n=== Plus gros retards ===");
  console.log(retards.slice(0, 5));

  console.log("\n=== Encaissements 2026 ===");
  ligne("Cotisations 2026 (centimes)", encaissementsCotisation2026, 738000);
  ligne("Adhésions 2026 (centimes)", encaissementsAdhesion2026, 140000);

  console.log("\n=== Comptes clos avec solde ===");
  console.log(comptesClosAvecSolde);

  console.log("\n=== Trop-perçus ===");
  console.log(tropPercus);

  console.log("\n=== Personnes ===");
  console.log(`Personnes actives (compte Actif, vivantes) : ${personnesActives} (indicatif section 8 : 204)`);
  ligne("Personnes décédées", personnesDecedees, 3);
}
