import { readFileSync } from "node:fs";
import type { CompteFinal, PaiementFinal } from "./transformer";

interface LigneParcours {
  numero: number;
  provisoire: boolean;
  nom: string;
  prenom: string;
  premierMoisPaye: string | null;
  dernierMoisPaye: string | null;
  nbMoisPayes: number;
  finType: string | null;
  finDate: string | null;
  statutPropose: string;
}

interface LignePaiementRef {
  numero: number;
  type: "cotisation" | "adhesion";
  periode: string;
  montantCentimes: number;
}

function parseCsv(chemin: string): string[][] {
  const texte = readFileSync(chemin, "utf8").replace(/^﻿/, "");
  return texte
    .split(/\r?\n/)
    .filter((l) => l.length > 0)
    .map((l) => l.split(";"));
}

export function chargerParcoursReference(chemin: string): Map<number, LigneParcours> {
  const [, ...lignes] = parseCsv(chemin);
  const carte = new Map<number, LigneParcours>();
  for (const l of lignes) {
    const numero = Number(l[0]);
    carte.set(numero, {
      numero,
      provisoire: l[1] === "oui",
      nom: l[2] ?? "",
      prenom: l[3] ?? "",
      premierMoisPaye: l[7] || null,
      dernierMoisPaye: l[8] || null,
      nbMoisPayes: Number(l[9] ?? 0),
      finType: l[16] || null,
      finDate: l[17] || null,
      statutPropose: l[18] ?? "",
    });
  }
  return carte;
}

export function chargerPaiementsReference(chemin: string): LignePaiementRef[] {
  const [, ...lignes] = parseCsv(chemin);
  return lignes.map((l) => ({
    numero: Number(l[0]),
    type: l[1] as "cotisation" | "adhesion",
    periode: l[2]!,
    montantCentimes: Math.round(Number(l[3]) * 100),
  }));
}

function cle(numero: number, type: string, periode: string): string {
  return `${numero}|${type}|${periode}`;
}

export interface RapportReconciliation {
  nbComptesObtenu: number;
  nbComptesAttendu: number;
  comptesManquants: number[];
  comptesEnTrop: number[];
  ecartsParcours: Array<{ numero: number; champ: string; obtenu: unknown; attendu: unknown }>;
  paiementsManquants: Array<{ numero: number; type: string; periode: string; montantCentimes: number }>;
  paiementsEnTrop: Array<{ numero: number; type: string; periode: string; montantCentimes: number }>;
  paiementsMontantDifferent: Array<{ numero: number; type: string; periode: string; obtenu: number; attendu: number }>;
  totalAdhesionsObtenu: number;
  totalCotisationsObtenu: number;
}

export function reconcilier(
  comptes: CompteFinal[],
  paiements: PaiementFinal[],
  parcoursRef: Map<number, LigneParcours>,
  paiementsRef: LignePaiementRef[]
): RapportReconciliation {
  const numerosObtenus = new Set(comptes.map((c) => c.numero));
  const numerosAttendus = new Set(parcoursRef.keys());

  const comptesManquants = [...numerosAttendus].filter((n) => !numerosObtenus.has(n)).sort((a, b) => a - b);
  const comptesEnTrop = [...numerosObtenus].filter((n) => !numerosAttendus.has(n)).sort((a, b) => a - b);

  const paiementsParCompte = new Map<number, PaiementFinal[]>();
  for (const p of paiements) {
    const liste = paiementsParCompte.get(p.compteNumero) ?? [];
    liste.push(p);
    paiementsParCompte.set(p.compteNumero, liste);
  }

  const ecartsParcours: RapportReconciliation["ecartsParcours"] = [];
  for (const [numero, ref] of parcoursRef) {
    if (!numerosObtenus.has(numero)) continue;
    const mesPaiements = (paiementsParCompte.get(numero) ?? []).filter((p) => p.type === "Cotisation");
    const periodes = mesPaiements.map((p) => p.moisConcerne!).sort();
    const premier = periodes[0]?.slice(0, 7) ?? null;
    const dernier = periodes.at(-1)?.slice(0, 7) ?? null;
    if (premier !== ref.premierMoisPaye) ecartsParcours.push({ numero, champ: "premier_mois_paye", obtenu: premier, attendu: ref.premierMoisPaye });
    if (dernier !== ref.dernierMoisPaye) ecartsParcours.push({ numero, champ: "dernier_mois_paye", obtenu: dernier, attendu: ref.dernierMoisPaye });
    if (periodes.length !== ref.nbMoisPayes) ecartsParcours.push({ numero, champ: "nb_mois_payes", obtenu: periodes.length, attendu: ref.nbMoisPayes });
  }

  const obtenusParCle = new Map<string, number>();
  for (const p of paiements) {
    const type = p.type === "Cotisation" ? "cotisation" : "adhesion";
    // Référence : période = "AAAA-MM" pour une cotisation, "AAAA" seul pour une adhésion.
    const periode = type === "cotisation" ? (p.moisConcerne?.slice(0, 7) ?? "?") : (p.moisConcerne?.slice(0, 4) ?? "?");
    obtenusParCle.set(cle(p.compteNumero, type, periode), p.montant);
  }
  const attendusParCle = new Map<string, number>();
  for (const r of paiementsRef) attendusParCle.set(cle(r.numero, r.type, r.periode), r.montantCentimes);

  const paiementsManquants: RapportReconciliation["paiementsManquants"] = [];
  const paiementsMontantDifferent: RapportReconciliation["paiementsMontantDifferent"] = [];
  for (const [k, montantAttendu] of attendusParCle) {
    const [numero, type, periode] = k.split("|");
    const montantObtenu = obtenusParCle.get(k);
    if (montantObtenu === undefined) {
      paiementsManquants.push({ numero: Number(numero), type: type!, periode: periode!, montantCentimes: montantAttendu });
    } else if (montantObtenu !== montantAttendu) {
      paiementsMontantDifferent.push({ numero: Number(numero), type: type!, periode: periode!, obtenu: montantObtenu, attendu: montantAttendu });
    }
  }
  const paiementsEnTrop: RapportReconciliation["paiementsEnTrop"] = [];
  for (const [k, montantObtenu] of obtenusParCle) {
    if (!attendusParCle.has(k)) {
      const [numero, type, periode] = k.split("|");
      paiementsEnTrop.push({ numero: Number(numero), type: type!, periode: periode!, montantCentimes: montantObtenu });
    }
  }

  return {
    nbComptesObtenu: comptes.length,
    nbComptesAttendu: parcoursRef.size,
    comptesManquants,
    comptesEnTrop,
    ecartsParcours,
    paiementsManquants,
    paiementsEnTrop,
    paiementsMontantDifferent,
    totalAdhesionsObtenu: paiements.filter((p) => p.type === "Adhesion").reduce((s, p) => s + p.montant, 0),
    totalCotisationsObtenu: paiements.filter((p) => p.type === "Cotisation").reduce((s, p) => s + p.montant, 0),
  };
}
