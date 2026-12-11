import { describe, expect, it } from "vitest";
import {
  dateLimiteAgeFamille,
  joursAvantAgeLimiteFamille,
  niveauAlerteAgeFamilleDuJour,
  prochainNiveauAAlerterAgeFamille,
} from "../src/ageLimiteFamille";

const NE_EN_1961 = "1961-06-15"; // 65 ans le 2026-06-15
const AGE_LIMITE = 65;

describe("dateLimiteAgeFamille", () => {
  it("ajoute l'âge limite à la date de naissance", () => {
    expect(dateLimiteAgeFamille(NE_EN_1961, AGE_LIMITE).toISOString().slice(0, 10)).toBe("2026-06-15");
  });
});

describe("niveauAlerteAgeFamilleDuJour", () => {
  it("Aucune à plus de 6 mois de l'âge limite", () => {
    expect(niveauAlerteAgeFamilleDuJour(NE_EN_1961, new Date("2025-11-01T00:00:00Z"), AGE_LIMITE)).toBe("Aucune");
  });

  it("Alerte6Mois pile 6 mois avant", () => {
    expect(niveauAlerteAgeFamilleDuJour(NE_EN_1961, new Date("2025-12-15T00:00:00Z"), AGE_LIMITE)).toBe("Alerte6Mois");
  });

  it("Alerte3Mois pile 3 mois avant", () => {
    expect(niveauAlerteAgeFamilleDuJour(NE_EN_1961, new Date("2026-03-15T00:00:00Z"), AGE_LIMITE)).toBe("Alerte3Mois");
  });

  it("AgeAtteint le jour de l'âge limite et après", () => {
    expect(niveauAlerteAgeFamilleDuJour(NE_EN_1961, new Date("2026-06-15T00:00:00Z"), AGE_LIMITE)).toBe("AgeAtteint");
    expect(niveauAlerteAgeFamilleDuJour(NE_EN_1961, new Date("2030-01-01T00:00:00Z"), AGE_LIMITE)).toBe("AgeAtteint");
  });
});

describe("prochainNiveauAAlerterAgeFamille", () => {
  it("renvoie le niveau quand rien n'a encore été notifié", () => {
    expect(prochainNiveauAAlerterAgeFamille(NE_EN_1961, new Date("2025-12-15T00:00:00Z"), "Aucune", AGE_LIMITE)).toBe("Alerte6Mois");
  });

  it("ne renotifie jamais le même niveau", () => {
    expect(prochainNiveauAAlerterAgeFamille(NE_EN_1961, new Date("2025-12-20T00:00:00Z"), "Alerte6Mois", AGE_LIMITE)).toBeNull();
  });

  it("avance au niveau suivant quand un nouveau seuil est franchi", () => {
    expect(prochainNiveauAAlerterAgeFamille(NE_EN_1961, new Date("2026-03-15T00:00:00Z"), "Alerte6Mois", AGE_LIMITE)).toBe(
      "Alerte3Mois"
    );
  });

  it("ne redescend jamais, même si on rejoue une date passée", () => {
    expect(prochainNiveauAAlerterAgeFamille(NE_EN_1961, new Date("2025-12-15T00:00:00Z"), "AgeAtteint", AGE_LIMITE)).toBeNull();
  });

  it("peut sauter directement à AgeAtteint si plusieurs seuils ont été manqués", () => {
    expect(prochainNiveauAAlerterAgeFamille(NE_EN_1961, new Date("2026-06-15T00:00:00Z"), "Aucune", AGE_LIMITE)).toBe("AgeAtteint");
  });
});

describe("joursAvantAgeLimiteFamille", () => {
  it("est positif avant la limite, négatif après", () => {
    expect(joursAvantAgeLimiteFamille(NE_EN_1961, new Date("2026-06-10T00:00:00Z"), AGE_LIMITE)).toBe(5);
    expect(joursAvantAgeLimiteFamille(NE_EN_1961, new Date("2026-06-20T00:00:00Z"), AGE_LIMITE)).toBe(-5);
  });
});
