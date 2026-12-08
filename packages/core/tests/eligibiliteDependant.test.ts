import { describe, expect, it } from "vitest";
import { dateLimiteEligibilite, joursAvantLimite, niveauAlerteDuJour, prochainNiveauAAlerter } from "../src/eligibiliteDependant";

const NE_EN_2005 = "2005-06-15"; // 21 ans le 2026-06-15

describe("dateLimiteEligibilite", () => {
  it("ajoute 21 ans à la date de naissance", () => {
    expect(dateLimiteEligibilite(NE_EN_2005).toISOString().slice(0, 10)).toBe("2026-06-15");
  });
});

describe("niveauAlerteDuJour", () => {
  it("Aucune à plus de 6 mois des 21 ans", () => {
    expect(niveauAlerteDuJour(NE_EN_2005, new Date("2025-11-01T00:00:00Z"))).toBe("Aucune");
  });

  it("Alerte6Mois pile 6 mois avant", () => {
    expect(niveauAlerteDuJour(NE_EN_2005, new Date("2025-12-15T00:00:00Z"))).toBe("Alerte6Mois");
  });

  it("Alerte3Mois pile 3 mois avant", () => {
    expect(niveauAlerteDuJour(NE_EN_2005, new Date("2026-03-15T00:00:00Z"))).toBe("Alerte3Mois");
  });

  it("NonEligible le jour des 21 ans et après", () => {
    expect(niveauAlerteDuJour(NE_EN_2005, new Date("2026-06-15T00:00:00Z"))).toBe("NonEligible");
    expect(niveauAlerteDuJour(NE_EN_2005, new Date("2030-01-01T00:00:00Z"))).toBe("NonEligible");
  });
});

describe("prochainNiveauAAlerter", () => {
  it("renvoie le niveau quand rien n'a encore été notifié", () => {
    expect(prochainNiveauAAlerter(NE_EN_2005, new Date("2025-12-15T00:00:00Z"), "Aucune")).toBe("Alerte6Mois");
  });

  it("ne renotifie jamais le même niveau", () => {
    expect(prochainNiveauAAlerter(NE_EN_2005, new Date("2025-12-20T00:00:00Z"), "Alerte6Mois")).toBeNull();
  });

  it("avance au niveau suivant quand un nouveau seuil est franchi", () => {
    expect(prochainNiveauAAlerter(NE_EN_2005, new Date("2026-03-15T00:00:00Z"), "Alerte6Mois")).toBe("Alerte3Mois");
  });

  it("ne redescend jamais, même si on rejoue une date passée", () => {
    expect(prochainNiveauAAlerter(NE_EN_2005, new Date("2025-12-15T00:00:00Z"), "NonEligible")).toBeNull();
  });

  it("peut sauter directement à NonEligible si plusieurs seuils ont été manqués", () => {
    expect(prochainNiveauAAlerter(NE_EN_2005, new Date("2026-06-15T00:00:00Z"), "Aucune")).toBe("NonEligible");
  });
});

describe("joursAvantLimite", () => {
  it("est positif avant la limite, négatif après", () => {
    expect(joursAvantLimite(NE_EN_2005, new Date("2026-06-10T00:00:00Z"))).toBe(5);
    expect(joursAvantLimite(NE_EN_2005, new Date("2026-06-20T00:00:00Z"))).toBe(-5);
  });
});
