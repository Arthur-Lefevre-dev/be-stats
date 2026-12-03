import { describe, expect, it } from "vitest";
import type { NormalizedDataset } from "./schema";
import {
  createWalloniaMapData,
  splitMapObservationsByGeometry,
} from "./wallonia-map";

const sourceUrl = "https://opendata.iweps.be/api/data/json/811501_1/com+period=all";
const dataset: NormalizedDataset = {
  schemaVersion: 1,
  generatedAt: "2026-12-02T00:00:00.000Z",
  sources: [
    {
      datasetId: "811501-1",
      publisher: "IWEPS",
      label: "Dépenses ordinaires communales",
      sourceUrl,
      retrievedAt: "2026-12-02T00:00:00.000Z",
      sourceUpdatedAt: "2026-03-18",
      recordCount: 1,
    },
  ],
  entities: [],
  categories: [],
  observations: [
    {
      entityId: "BE-WAL-25005",
      entityName: "Beauvechain",
      entityType: "municipality",
      niCode: "25005",
      year: 2024,
      flow: "expense",
      category: "expense",
      categoryLabel: "Dépenses communales",
      subcategory: "ordinary",
      perCapitaEUR: 1_234,
      unit: "EUR_PER_CAPITA",
      source: "iweps",
      sourceIndicatorId: "811501-1",
      sourceUrl,
      sourceUpdatedAt: "2026-03-18",
      accountingBasis: "local-accounts",
    },
  ],
};

describe("createWalloniaMapData", () => {
  it("keeps local per-capita values and their NIS code", () => {
    const result = createWalloniaMapData({
      ...dataset,
      sources: [
        ...dataset.sources,
        ...[
          "811500-1",
          "811502-1",
          "811503-1",
          "811506-0",
        ].map((datasetId) => ({
          datasetId,
          publisher: "IWEPS",
          label: datasetId,
          sourceUrl,
          retrievedAt: "2026-12-02T00:00:00.000Z",
          sourceUpdatedAt: "2026-03-18",
          recordCount: 0,
        })),
      ],
    });

    expect(result.years).toEqual([2024]);
    expect(result.observations).toEqual([
      {
        niCode: "25005",
        entityType: "municipality",
        year: 2024,
        sourceIndicatorId: "811501-1",
        amountEURPerCapita: 1_234,
      },
    ]);
  });

  it("rejects map observations without a verified NIS code or per-capita value", () => {
    const invalidDataset: NormalizedDataset = {
      ...dataset,
      sources: [
        ...dataset.sources,
        ...[
          "811500-1",
          "811502-1",
          "811503-1",
          "811506-0",
        ].map((datasetId) => ({
          datasetId,
          publisher: "IWEPS",
          label: datasetId,
          sourceUrl,
          retrievedAt: "2026-12-02T00:00:00.000Z",
          sourceUpdatedAt: "2026-03-18",
          recordCount: 0,
        })),
      ],
      observations: [
        {
          ...dataset.observations[0]!,
          niCode: undefined,
          perCapitaEUR: undefined,
          amountEUR: 1_234,
          unit: "EUR",
        },
      ],
    };

    expect(() => createWalloniaMapData(invalidDataset)).toThrow(
      "Invalid local map observation",
    );
  });
});

describe("splitMapObservationsByGeometry", () => {
  it("does not join a changed municipality code to an older boundary by name", () => {
    const observation = {
      niCode: "82039",
      entityType: "municipality",
      year: 2024,
      sourceIndicatorId: "811501-1",
      amountEURPerCapita: 1_680.7,
    } as const;

    expect(
      splitMapObservationsByGeometry(
        [observation],
        new Set(["82003"]),
      ),
    ).toEqual({
      mapped: [],
      unmappedNiCodes: ["82039"],
    });
  });
});
