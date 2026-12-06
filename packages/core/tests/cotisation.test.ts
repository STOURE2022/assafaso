import { describe, expect, it } from "vitest";
import {
  adhesionPayee,
  aRelancer,
  cotisationsDues,
  cotisationsPayees,
  moisDus,
  moisRetard,
  niveauRelance,
  resteAdhesion,
  resteCotisations,
  resteTotal,
  statutPaiementCompte,
  tarifDuCompte,
  tropPercu,
  type Compte,
  type Paiement,
  type ParametresTarifs,
} from "../src/cotisation";

const params: ParametresTarifs = {
  tarifFamille: 1000, // 10,00 €
  tarifIndividuel: 1000,
  debutSuivi: "2024-01-01",
  seuils: { niveau1: 1, niveau2: 2, niveau3: 4, niveau4: 6 },
};

const moisRef = "2026-11-01"; // 04/12/2026, jour limite 10 -> référence 11/2026

function compte(overrides: Partial<Compte>): Compte {
  return {
    numero: 118322,
    formule: "Individuel",
    statut: "Actif",
    debutCotisation: "2024-10-01",
    finCotisation: null,
    fraisAdhesionDus: 0,
    ...overrides,
  };
}

describe("tarifDuCompte", () => {
  it("retient le tarif selon la formule", () => {
    expect(tarifDuCompte(compte({ formule: "Famille" }), params)).toBe(1000);
    expect(tarifDuCompte(compte({ formule: "Individuel" }), params)).toBe(1000);
  });
});

describe("moisDus / cotisationsDues", () => {
  it("compte les mois entre le début de cotisation et le mois de référence, bornes incluses", () => {
    const c = compte({ debutCotisation: "2026-01-01" });
    expect(moisDus(c, params, moisRef)).toBe(11); // janvier à novembre 2026
    expect(cotisationsDues(c, params, moisRef)).toBe(11 * 1000);
  });

  it("ignore tout ce qui précède le début du suivi", () => {
    const c = compte({ debutCotisation: "2017-01-01" });
    expect(moisDus(c, params, moisRef)).toBe(monthsBetween("2024-01-01", moisRef));
  });

  it("s'arrête au mois de fin de cotisation pour un compte clos", () => {
    const c = compte({ statut: "Abandon", debutCotisation: "2026-01-01", finCotisation: "2026-03-01" });
    expect(moisDus(c, params, moisRef)).toBe(3); // janvier à mars
  });

  it("ne descend jamais sous 0", () => {
    const c = compte({ debutCotisation: "2027-01-01" }); // débute après le mois de référence
    expect(moisDus(c, params, moisRef)).toBe(0);
  });
});

function monthsBetween(a: string, b: string): number {
  const [ay, am] = a.split("-").map(Number);
  const [by, bm] = b.split("-").map(Number);
  return (by! * 12 + bm! - 1) - (ay! * 12 + am! - 1) + 1;
}

describe("restes et avance indépendante", () => {
  it("une avance sur la cotisation n'est pas déduite du reste d'adhésion, et inversement", () => {
    const resteCot = resteCotisations(5000, 6000); // payé plus que dû
    const resteAdh = resteAdhesion(12000, 0); // adhésion pas encore payée
    expect(resteCot).toBe(0);
    expect(resteAdh).toBe(12000);
    expect(resteTotal(resteCot, resteAdh)).toBe(12000);
  });
});

describe("moisRetard", () => {
  it("arrondit au-dessus", () => {
    expect(moisRetard(1000, 1000)).toBe(1);
    expect(moisRetard(1001, 1000)).toBe(2);
    expect(moisRetard(0, 1000)).toBe(0);
  });
});

describe("niveauRelance", () => {
  const c = compte({});
  it("0 si le compte n'est pas actif, même avec du retard", () => {
    expect(niveauRelance(compte({ statut: "Abandon" }), 10, 0, params.seuils)).toBe(0);
  });
  it("seuils 1/2/4/6 mois", () => {
    expect(niveauRelance(c, 0, 0, params.seuils)).toBe(0);
    expect(niveauRelance(c, 1, 0, params.seuils)).toBe(1);
    expect(niveauRelance(c, 2, 0, params.seuils)).toBe(2);
    expect(niveauRelance(c, 3, 0, params.seuils)).toBe(2);
    expect(niveauRelance(c, 4, 0, params.seuils)).toBe(3);
    expect(niveauRelance(c, 5, 0, params.seuils)).toBe(3);
    expect(niveauRelance(c, 6, 0, params.seuils)).toBe(4);
    expect(niveauRelance(c, 11, 0, params.seuils)).toBe(4);
  });
  it("un reste d'adhésion seul donne le niveau 1", () => {
    expect(niveauRelance(c, 0, 12000, params.seuils)).toBe(1);
  });
});

describe("aRelancer", () => {
  it("jamais si niveau 0", () => {
    expect(aRelancer(0, null, 14, new Date("2026-12-04"))).toBe(false);
  });
  it("oui si aucune relance précédente", () => {
    expect(aRelancer(1, null, 14, new Date("2026-12-04"))).toBe(true);
  });
  it("non si la dernière relance est plus récente que le délai minimum", () => {
    expect(aRelancer(1, new Date("2026-12-01"), 14, new Date("2026-12-04"))).toBe(false);
  });
  it("oui si la dernière relance dépasse le délai minimum", () => {
    expect(aRelancer(1, new Date("2026-11-01"), 14, new Date("2026-12-04"))).toBe(true);
  });
});

describe("statutPaiementCompte", () => {
  it("à jour sans paiement d'avance", () => {
    const c = compte({ debutCotisation: "2026-11-01" });
    const paiements: Paiement[] = [
      { compteNumero: c.numero, type: "Cotisation", moisConcerne: "2026-11-01", montant: 1000, statut: "valide" },
    ];
    expect(statutPaiementCompte(c, paiements, params, moisRef).statut).toBe("a_jour");
  });

  it("à jour en avance si un mois postérieur au mois de référence est payé", () => {
    const c = compte({ debutCotisation: "2026-11-01" });
    const paiements: Paiement[] = [
      { compteNumero: c.numero, type: "Cotisation", moisConcerne: "2026-11-01", montant: 1000, statut: "valide" },
      { compteNumero: c.numero, type: "Cotisation", moisConcerne: "2026-12-01", montant: 1000, statut: "valide" },
    ];
    expect(statutPaiementCompte(c, paiements, params, moisRef).statut).toBe("a_jour_avance");
  });

  it("retard N mois", () => {
    const c = compte({ debutCotisation: "2026-01-01" }); // 11 mois dus au mois de référence
    expect(statutPaiementCompte(c, [], params, moisRef)).toEqual({ statut: "retard", moisRetard: 11 });
  });

  it("frais d'adhésion à régler quand la cotisation est à jour mais pas l'adhésion", () => {
    const c = compte({ debutCotisation: "2026-11-01", fraisAdhesionDus: 12000 });
    const paiements: Paiement[] = [
      { compteNumero: c.numero, type: "Cotisation", moisConcerne: "2026-11-01", montant: 1000, statut: "valide" },
    ];
    expect(statutPaiementCompte(c, paiements, params, moisRef).statut).toBe("adhesion_a_regler");
  });

  it("compte clos avec solde dû", () => {
    const c = compte({ statut: "Abandon", debutCotisation: "2026-01-01", finCotisation: "2026-03-01" });
    expect(statutPaiementCompte(c, [], params, moisRef).statut).toBe("compte_clos_solde_du");
  });

  it("les paiements en attente, refusés ou annulés ne comptent jamais", () => {
    const c = compte({ debutCotisation: "2026-11-01" });
    const paiements: Paiement[] = [
      { compteNumero: c.numero, type: "Cotisation", moisConcerne: "2026-11-01", montant: 1000, statut: "en_attente_validation" },
    ];
    expect(statutPaiementCompte(c, paiements, params, moisRef).statut).toBe("retard");
  });
});

describe("tropPercu", () => {
  it("signale les paiements au-delà de la fin de cotisation d'un compte clos", () => {
    const c = compte({ statut: "Décédé", debutCotisation: "2025-01-01", finCotisation: "2026-05-01" });
    const paiements: Paiement[] = [
      { compteNumero: c.numero, type: "Cotisation", moisConcerne: "2026-06-01", montant: 1000, statut: "valide" },
      { compteNumero: c.numero, type: "Cotisation", moisConcerne: "2026-07-01", montant: 1000, statut: "valide" },
    ];
    expect(tropPercu(c, paiements)).toBe(2000);
  });

  it("zéro pour un compte actif (pas de fin de cotisation)", () => {
    expect(tropPercu(compte({}), [])).toBe(0);
  });
});

describe("cotisationsPayees / adhesionPayee", () => {
  it("ne somme que les paiements validés du type demandé", () => {
    const n = 118322;
    const paiements: Paiement[] = [
      { compteNumero: n, type: "Cotisation", moisConcerne: "2026-11-01", montant: 1000, statut: "valide" },
      { compteNumero: n, type: "Cotisation", moisConcerne: "2026-12-01", montant: 1000, statut: "annule" },
      { compteNumero: n, type: "Adhesion", moisConcerne: null, montant: 12000, statut: "valide" },
    ];
    expect(cotisationsPayees(paiements, n)).toBe(1000);
    expect(adhesionPayee(paiements, n)).toBe(12000);
  });
});
