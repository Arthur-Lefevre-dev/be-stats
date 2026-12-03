import { describe, expect, it } from "vitest";
import {
  createNationalDashboardData,
  nationalDashboardData,
  type NationalDashboardData,
} from "./national-dashboard";
import type { NormalizedDataset, NormalizedObservation } from "./schema";
import fr from "../../messages/fr.json";
import nl from "../../messages/nl.json";
import en from "../../messages/en.json";
import de from "../../messages/de.json";

const sourceUrl = "https://example.test/eurostat";

function observation(
  overrides: Partial<NormalizedObservation> &
    Pick<NormalizedObservation, "category" | "flow" | "sourceIndicatorId">,
): NormalizedObservation {
  return {
    entityId: "BE",
    entityName: "Belgique",
    entityType: "country",
    year: 2024,
    categoryLabel: overrides.category,
    amountEUR: 10,
    unit: "EUR",
    source: "eurostat",
    sourceUrl,
    sourceUpdatedAt: "2026-10-21T11:00:00+0200",
    accountingBasis: "esa2010",
    ...overrides,
  };
}

const dataset: NormalizedDataset = {
  schemaVersion: 1,
  generatedAt: "2026-12-02T21:05:53.975Z",
  sources: [
    {
      datasetId: "gov_10a_main:TE",
      publisher: "Eurostat",
      label: "Main aggregates",
      sourceUrl,
      retrievedAt: "2026-12-02T21:05:53.975Z",
      sourceUpdatedAt: "2026-10-21T11:00:00+0200",
      recordCount: 1,
    },
    {
      datasetId: "gov_10a_exp:COFOG",
      publisher: "Eurostat",
      label: "Government expenditure by function",
      sourceUrl,
      retrievedAt: "2026-12-02T21:05:53.975Z",
      sourceUpdatedAt: "2026-10-21T23:00:00+0200",
      recordCount: 2,
    },
  ],
  entities: [],
  categories: [
    {
      categoryId: "eurostat:GOV_10A_EXP:GF01:",
      flow: "expense",
      source: "eurostat",
      sourceCode: "GF01",
      sourceIndicatorId: "GOV_10A_EXP",
      labels: {
        fr: "Services publics",
        en: "Public services",
        de: "Öffentliche Dienste",
      },
    },
  ],
  observations: [
    observation({
      category: "TE",
      flow: "expense",
      sourceIndicatorId: "GOV_10A_MAIN",
    }),
    observation({
      category: "TOTAL",
      flow: "expense",
      sourceIndicatorId: "GOV_10A_EXP",
      amountEUR: 10,
    }),
    observation({
      category: "GF01",
      flow: "expense",
      sourceIndicatorId: "GOV_10A_EXP",
      amountEUR: 10,
    }),
    observation({
      category: "GD",
      flow: "debt",
      sourceIndicatorId: "GOV_10DD_EDPT1",
      amountEUR: 20,
    }),
    observation({
      category: "811500-1",
      flow: "revenue",
      sourceIndicatorId: "811500-1",
      source: "iweps",
      entityId: "BE-WAL-25005",
      entityType: "municipality",
      perCapitaEUR: 100,
      amountEUR: undefined,
      unit: "EUR_PER_CAPITA",
      accountingBasis: "local-accounts",
    }),
  ],
};

describe("national dashboard data", () => {
  it("keeps national aggregates separate from COFOG categories and local accounts", () => {
    const result: NationalDashboardData = createNationalDashboardData(dataset);

    expect(result.points.map(({ category }) => category)).toEqual([
      "TE",
      "TOTAL",
      "GF01",
      "GD",
    ]);
    expect(result.years).toEqual([2024]);
    expect(result.cofogYears).toEqual([2024]);
    expect(result.categories[0]?.labels).toEqual({
      fr: "Services publics",
      en: "Public services",
      de: "Öffentliche Dienste",
    });
  });

  it("provides an explanation in every language for each published COFOG function and subfunction", () => {
    const codes = nationalDashboardData.categories
      .map((category) => category.sourceCode)
      .filter((code) => /^GF\d{2}(?:\d{2})?$/.test(code));
    expect(codes.length).toBeGreaterThan(0);

    for (const [locale, messages] of Object.entries({ fr, nl, en, de })) {
      const descriptions = new Map(Object.entries(messages.cofogDescriptions));
      const missing = codes.filter((code) => !descriptions.get(code)?.trim());
      expect(missing, `Missing ${locale} COFOG explanations`).toEqual([]);
    }
  });
});
