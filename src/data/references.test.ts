import { describe, expect, it } from "vitest";

import { buildReferenceTables } from "./references";
import type { NormalizedObservation } from "./schema";

const walloniaObservation: NormalizedObservation = {
  entityId: "BE-WAL-25005",
  entityName: "Beauvechain",
  entityType: "municipality",
  niCode: "25005",
  year: 2024,
  flow: "revenue",
  category: "revenue",
  categoryLabel: "Recettes communales",
  subcategory: "ordinary",
  perCapitaEUR: 1162.1,
  unit: "EUR_PER_CAPITA",
  source: "iweps",
  sourceIndicatorId: "811500-1",
  sourceUrl: "https://example.test/data",
  sourceUpdatedAt: "2026-03-18",
  accountingBasis: "local-accounts",
};

const eurostatObservation: NormalizedObservation = {
  entityId: "BE",
  entityName: "Belgique",
  entityType: "country",
  year: 2024,
  flow: "expense",
  category: "GF01",
  categoryLabel: "Services généraux des administrations publiques",
  amountEUR: 44_305_600_000,
  unit: "EUR",
  source: "eurostat",
  sourceIndicatorId: "GOV_10A_EXP",
  sourceUrl: "https://example.test/eurostat",
  sourceUpdatedAt: "2026-10-21T23:00:00+0200",
  accountingBasis: "esa2010",
};

describe("reference tables", () => {
  it("creates only source-backed entities and category labels", () => {
    const references = buildReferenceTables([walloniaObservation]);

    expect(references.entities).toContainEqual(
      expect.objectContaining({
        entityId: "BE-WAL",
        entityType: "region",
        entityName: "Région wallonne",
      }),
    );
    expect(references.entities).toContainEqual(
      expect.objectContaining({
        entityId: "BE-WAL-25005",
        parentEntityId: "BE-WAL",
        niCode: "25005",
      }),
    );
    expect(references.categories).toContainEqual(
      expect.objectContaining({
        sourceCode: "revenue",
        labels: { fr: "Recettes communales" },
      }),
    );
  });

  it("rejects conflicting names for the same entity code", () => {
    expect(() =>
      buildReferenceTables([
        walloniaObservation,
        { ...walloniaObservation, entityName: "Autre commune" },
      ]),
    ).toThrow(/Conflicting reference data/);
  });

  it("adds verified Eurostat labels while retaining the French source label", () => {
    const references = buildReferenceTables([eurostatObservation], {
      GF01: {
        en: "General public services",
        de: "Allgemeine öffentliche Verwaltung",
      },
    });

    expect(references.categories[0]?.labels).toEqual({
      fr: "Services généraux des administrations publiques",
      en: "General public services",
      de: "Allgemeine öffentliche Verwaltung",
    });
  });
});
