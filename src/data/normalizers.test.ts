import { describe, expect, it } from "vitest";

import {
  normalizeEurostatCofog,
  normalizeEurostatMain,
  normalizeWalstatRows,
  type WalstatSeriesDefinition,
} from "./normalizers";
import { parseWalstatCatalog } from "./walstat-catalog";

const eurostatBase = {
  version: "2.0",
  class: "dataset" as const,
  label: "Test dataset",
  source: "ESTAT",
  updated: "2026-10-21T11:00:00+0200",
  extension: { id: "GOV_10A_MAIN" },
};

function makeMainFixture(geoCode = "BE", geoLabel = "Belgique") {
  return {
    ...eurostatBase,
    id: ["freq", "unit", "sector", "na_item", "geo", "time"],
    size: [1, 1, 1, 1, 1, 3],
    dimension: {
      freq: { category: { index: { A: 0 }, label: { A: "Annuel" } } },
      unit: {
        category: { index: { MIO_EUR: 0 }, label: { MIO_EUR: "Million euro" } },
      },
      sector: {
        category: {
          index: { S13: 0 },
          label: { S13: "Administrations publiques" },
        },
      },
      na_item: {
        category: {
          index: { B9: 0 },
          label: { B9: "Capacité/besoin de financement" },
        },
      },
      geo: {
        category: {
          index: { [geoCode]: 0 },
          label: { [geoCode]: geoLabel },
        },
      },
      time: {
        category: {
          index: { "2022": 0, "2023": 1, "2024": 2 },
          label: { "2022": "2022", "2023": "2023", "2024": "2024" },
        },
      },
    },
    value: { "0": 1.2, "2": -3.4 },
    status: { "2": "p" },
  };
}

describe("Eurostat normalizers", () => {
  it("converts million euros, retains negative balances and omits missing cells", () => {
    const result = normalizeEurostatMain(
      makeMainFixture(),
      "https://example.test/data",
      "B9",
      "balance",
    );

    expect(result.observations).toHaveLength(2);
    expect(result.observations[0]).toMatchObject({
      year: 2022,
      flow: "balance",
      amountEUR: 1_200_000,
      unit: "EUR",
      entityName: "Belgique",
    });
    expect(result.observations[1]).toMatchObject({
      year: 2024,
      amountEUR: -3_400_000,
      statusCode: "p",
    });
    expect(result.missingCellCount).toBe(1);
  });

  it("decodes COFOG categories using the JSON-stat dimension order", () => {
    const result = normalizeEurostatCofog(
      {
        ...eurostatBase,
        extension: { id: "GOV_10A_EXP" },
        id: ["freq", "unit", "sector", "cofog99", "na_item", "geo", "time"],
        size: [1, 1, 1, 2, 1, 1, 2],
        dimension: {
          freq: { category: { index: { A: 0 }, label: { A: "Annuel" } } },
          unit: {
            category: {
              index: { MIO_EUR: 0 },
              label: { MIO_EUR: "Million euro" },
            },
          },
          sector: {
            category: {
              index: { S13: 0 },
              label: { S13: "Administrations publiques" },
            },
          },
          cofog99: {
            category: {
              index: { TOTAL: 0, GF01: 1 },
              label: { TOTAL: "Total", GF01: "Services publics" },
            },
          },
          na_item: {
            category: {
              index: { TE: 0 },
              label: { TE: "Dépenses" },
            },
          },
          geo: { category: { index: { BE: 0 }, label: { BE: "Belgique" } } },
          time: {
            category: {
              index: { "2023": 0, "2024": 1 },
              label: { "2023": "2023", "2024": "2024" },
            },
          },
        },
        value: { "0": 10, "1": 11, "2": 2, "3": 3 },
      },
      "https://example.test/cofog",
    );

    expect(result.observations).toHaveLength(4);
    expect(result.observations[2]).toMatchObject({
      category: "GF01",
      categoryLabel: "Services publics",
      year: 2023,
      amountEUR: 2_000_000,
    });
    expect(result.missingCellCount).toBe(0);
  });

  it("rejects a response with an unexpected Eurostat slice", () => {
    expect(() =>
      normalizeEurostatMain(
        makeMainFixture("FR", "France"),
        "https://example.test/data",
        "B9",
        "balance",
      ),
    ).toThrow(/Unexpected Eurostat geo code/);
  });

  it("normalizes multiple requested revenue items without accepting other items", () => {
    const base = makeMainFixture();
    const fixture = {
      ...base,
      size: [1, 1, 1, 2, 1, 3],
      dimension: {
        ...base.dimension,
        na_item: { category: {
          index: { D2REC: 0, D5REC: 1 },
          label: { D2REC: "Production", D5REC: "Revenu" },
        } },
      },
      value: { "0": 1.2, "3": -3.4 },
    };
    const result = normalizeEurostatMain(fixture, "https://example.test/data", ["D2REC", "D5REC"], "revenue");
    expect(result.observations.map(({ category, amountEUR }) => [category, amountEUR])).toEqual([
      ["D2REC", 1_200_000], ["D5REC", -3_400_000],
    ]);
    expect(() => normalizeEurostatMain(fixture, "https://example.test/data", ["D2REC"], "revenue"))
      .toThrow(/Unexpected Eurostat na_item code/);
  });
});

describe("WalStat catalog parser", () => {
  it("extracts the verified indicator vintage and per-capita unit", () => {
    const xml = `<?xml version="1.0"?>
      <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"
        xmlns:dcat="http://www.w3.org/ns/dcat#"
        xmlns:dct="http://purl.org/dc/terms/"
        xmlns:stat="http://data.europa.eu/(xyz)/statdcat-ap/"
        xmlns:skos="http://www.w3.org/2004/02/skos/core#"
        xmlns:rdfs="http://www.w3.org/2000/01/rdf-schema#">
        <dcat:Dataset>
          <dct:identifier>811500-1</dct:identifier>
          <dct:title>Recettes ordinaires</dct:title>
          <dct:modified>2026-03-18</dct:modified>
          <stat:statMeasure>
            <skos:prefLabel><rdfs:label>euro(s)/habitant</rdfs:label></skos:prefLabel>
          </stat:statMeasure>
        </dcat:Dataset>
      </rdf:RDF>`;

    expect(parseWalstatCatalog(xml, "811500-1")).toMatchObject({
      id: "811500-1",
      title: "Recettes ordinaires",
      modified: "2026-03-18",
      unit: "euro(s)/habitant",
    });
  });

  describe("WalStat normalizer", () => {
    const definition: WalstatSeriesDefinition = {
      indicatorId: "811500-1",
      apiId: "811500_1",
      level: "com",
      entityType: "municipality",
      flow: "revenue",
      category: "revenue",
      categoryLabel: "Recettes communales",
      subcategory: "ordinary",
    };

    it("keeps per-capita units and reports unavailable rows without zero-filling", () => {
      const result = normalizeWalstatRows(
        [
          {
            ins: "25005",
            type_entite: "Commune",
            entite: "Beauvechain",
            periode: "année 2024",
            valeur: "1162.1",
          },
          {
            ins: "53068",
            type_entite: "Commune",
            entite: "Quiévrain",
            periode: "année 2024",
            valeur: "non disponible",
          },
        ],
        definition,
        { modified: "2026-03-18", unit: "euro(s)/habitant" },
        "https://example.test/walstat",
      );

      expect(result.observations).toHaveLength(1);
      expect(result.observations[0]).toMatchObject({
        niCode: "25005",
        year: 2024,
        perCapitaEUR: 1162.1,
        unit: "EUR_PER_CAPITA",
      });
      expect(result.observations[0]).not.toHaveProperty("amountEUR");
      expect(result.unavailableRows).toEqual([
        { entity: "Quiévrain", year: 2024, niCode: "53068" },
      ]);
    });

    it("rejects unexpected units rather than mislabeling the values", () => {
      expect(() =>
        normalizeWalstatRows(
          [],
          definition,
          { modified: "2026-03-18", unit: "EUR" },
          "https://example.test/walstat",
        ),
      ).toThrow(/unexpected unit/);
    });
  });

  it("fails explicitly when an indicator is absent", () => {
    expect(() => parseWalstatCatalog("<rdf:RDF/>", "missing")).toThrow(
      /has no indicator/,
    );
  });
});
