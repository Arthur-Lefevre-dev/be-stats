import { describe, expect, it } from "vitest";
import { federalBudgetSchema, normalizeFederalBudgetRows } from "./federal-budget";

const row = {
  year: "2024", section: "01", sectionFr: "Dotations", sectionNl: "Dotaties",
  division: "30", divisionFr: "Division", divisionNl: "Afdeling",
  program: "2", programFr: "Programme", programNl: "Programma",
  activity: "1", sec1: "41", sec2: "70", number: "01", letter: "#",
  creditType: "30", commitment: 222, liquidation: 220,
};

describe("federal budget normalization", () => {
  it("sums distinct allocations within a program and converts thousands of euros", () => {
    const result = normalizeFederalBudgetRows([
      row, { ...row, activity: "2", commitment: 943, liquidation: 940 },
    ], 2024);
    expect(result[0]).toMatchObject({
      code: "01.30.2", commitmentEUR: 1_165_000, liquidationEUR: 1_160_000,
    });
  });

  it("rejects duplicated allocations and inconsistent program labels", () => {
    expect(() => normalizeFederalBudgetRows([row, row], 2024)).toThrow("Duplicate budget allocation");
    expect(() => normalizeFederalBudgetRows([row, { ...row, activity: "2", programFr: "Autre" }], 2024)).toThrow("Conflicting budget labels");
  });

  it("rejects missing credit values rather than treating them as zero", () => {
    expect(() => normalizeFederalBudgetRows([{ ...row, liquidation: null }], 2024)).toThrow();
  });

  it("accepts historic rows without a letter but rejects a mismatched year", () => {
    expect(normalizeFederalBudgetRows([{ ...row, year: "2021", letter: null }], 2021)).toHaveLength(1);
    expect(() => normalizeFederalBudgetRows([row], 2021)).toThrow("Unexpected budget year");
  });

  it("preserves negative credit amounts present in historic debt allocations", () => {
    expect(normalizeFederalBudgetRows([{ ...row, commitment: -155374, liquidation: -155374 }], 2024)[0])
      .toMatchObject({ commitmentEUR: -155_374_000, liquidationEUR: -155_374_000 });
  });

  it("allows the same version across years but rejects a duplicate year and version", () => {
    const budget = {
      year: 2024, version: "initial", sourceUrl: "https://example.org/budget",
      sourceUpdatedAt: null, programs: normalizeFederalBudgetRows([row], 2024),
    };
    const generatedAt = "2026-12-03T00:00:00.000Z";
    expect(federalBudgetSchema.safeParse({ generatedAt, budgets: [budget, { ...budget, year: 2023 }] }).success).toBe(true);
    expect(federalBudgetSchema.safeParse({ generatedAt, budgets: [budget, budget] }).success).toBe(false);
  });
});
