import { describe, expect, it } from "vitest";
import { addMonths, moisAPayer, moisReference, monthsBetweenInclusive } from "../src/dates";

describe("moisReference", () => {
  const jourLimite = 10;

  it("retient le mois courant quand le jour >= jour limite", () => {
    expect(moisReference(new Date("2026-12-10T00:00:00Z"), jourLimite)).toBe("2026-12-01");
    expect(moisReference(new Date("2026-12-31T00:00:00Z"), jourLimite)).toBe("2026-12-01");
  });

  it("retient le mois précédent quand le jour < jour limite", () => {
    expect(moisReference(new Date("2026-12-09T00:00:00Z"), jourLimite)).toBe("2026-11-01");
    expect(moisReference(new Date("2026-01-01T00:00:00Z"), jourLimite)).toBe("2025-12-01");
  });

  it("cas de référence du cahier des charges : 04/12/2026, jour limite 10 -> 11/2026", () => {
    expect(moisReference(new Date("2026-12-04T00:00:00Z"), jourLimite)).toBe("2026-11-01");
  });
});

describe("addMonths / monthsBetweenInclusive", () => {
  it("ajoute des mois en franchissant l'année", () => {
    expect(addMonths("2026-11-01", 2)).toBe("2027-01-01");
    expect(addMonths("2026-01-01", -1)).toBe("2025-12-01");
  });

  it("compte les mois bornes incluses", () => {
    expect(monthsBetweenInclusive("2026-01-01", "2026-01-01")).toBe(1);
    expect(monthsBetweenInclusive("2026-01-01", "2026-12-01")).toBe(12);
  });

  it("ne descend jamais sous 0", () => {
    expect(monthsBetweenInclusive("2026-06-01", "2026-01-01")).toBe(0);
  });
});

describe("moisAPayer", () => {
  it("génère N mois consécutifs à partir du mois de départ", () => {
    expect(moisAPayer("2026-11-01", 3)).toEqual(["2026-11-01", "2026-12-01", "2027-01-01"]);
  });
});
