import { describe, expect, it } from "vitest";
import { ageAnnees, fraisAdhesionSelonAge, type ParametresFraisAdhesion } from "../src/fraisAdhesionSenior";

const PARAMS: ParametresFraisAdhesion = { fraisAdhesionStandard: 12000, fraisAdhesionSenior: 80000, ageSeniorMin: 65, ageSeniorMax: 74 };

describe("ageAnnees", () => {
  it("calcule l'âge révolu, anniversaire pas encore passé cette année", () => {
    expect(ageAnnees("1960-12-20", new Date("2026-10-15T00:00:00Z"))).toBe(65);
  });

  it("calcule l'âge révolu, anniversaire déjà passé cette année", () => {
    expect(ageAnnees("1960-06-20", new Date("2026-10-15T00:00:00Z"))).toBe(66);
  });

  it("jour exact de l'anniversaire : âge déjà incrémenté", () => {
    expect(ageAnnees("1960-10-15", new Date("2026-10-15T00:00:00Z"))).toBe(66);
  });
});

describe("fraisAdhesionSelonAge", () => {
  it("personne seule dans la tranche 65-74 ans : frais senior", () => {
    expect(fraisAdhesionSelonAge("Individuel", "1960-12-20", new Date("2026-10-15T00:00:00Z"), PARAMS)).toBe(80000);
  });

  it("borne haute incluse (74 ans)", () => {
    expect(fraisAdhesionSelonAge("Individuel", "1952-01-01", new Date("2026-06-01T00:00:00Z"), PARAMS)).toBe(80000);
  });

  it("75 ans : frais standard (hors tranche)", () => {
    expect(fraisAdhesionSelonAge("Individuel", "1951-01-01", new Date("2026-06-01T00:00:00Z"), PARAMS)).toBe(12000);
  });

  it("64 ans : frais standard (hors tranche)", () => {
    expect(fraisAdhesionSelonAge("Individuel", "1962-01-01", new Date("2026-06-01T00:00:00Z"), PARAMS)).toBe(12000);
  });

  it("formule Famille : toujours le frais standard, même dans la tranche d'âge", () => {
    expect(fraisAdhesionSelonAge("Famille", "1960-12-20", new Date("2026-10-15T00:00:00Z"), PARAMS)).toBe(12000);
  });

  it("date de naissance inconnue : frais standard", () => {
    expect(fraisAdhesionSelonAge("Individuel", null, new Date("2026-10-15T00:00:00Z"), PARAMS)).toBe(12000);
  });
});
