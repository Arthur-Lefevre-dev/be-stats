import { describe, expect, it } from "vitest";
import { inflationEquivalent, normalizeInflation } from "./inflation";

const response = {
  version: "2.0", class: "dataset", label: "HICP", source: "Eurostat",
  updated: "2026-02-06T23:00:00+01:00",
  id: ["freq", "unit", "coicop", "geo", "time"], size: [1, 1, 1, 1, 2],
  dimension: {
    freq: { category: { index: { A: 0 }, label: { A: "Annual" } } },
    unit: { category: { index: { INX_A_AVG: 0 }, label: { INX_A_AVG: "Index" } } },
    coicop: { category: { index: { CP00: 0 }, label: { CP00: "Total" } } },
    geo: { category: { index: { BE: 0 }, label: { BE: "Belgium" } } },
    time: { category: { index: { "2024": 0, "2025": 1 }, label: { "2024": "2024", "2025": "2025" } } },
  },
  value: { "0": 131.52, "1": 135.49 }, extension: { id: "PRC_HICP_AIND" },
};

describe("annual inflation", () => {
  it("uses annual index ratios and the most recent completed year", () => {
    const data = normalizeInflation(response, "https://example.test", "2026-12-01T00:00:00Z");
    const result = inflationEquivalent(data, 115_000_000, 2024);
    expect(result?.referenceYear).toBe(2025);
    expect(result?.amount).toBeCloseTo(115_000_000 * 135.49 / 131.52);
    expect(inflationEquivalent(data, 115, 1995)).toBeUndefined();
  });

  it("rejects a wrong unit and does not invent missing observations", () => {
    expect(() => normalizeInflation({ ...response, size: [1, 2, 1, 1, 2] }, "https://example.test", "2026-12-01T00:00:00Z")).toThrow();
    const data = normalizeInflation({ ...response, value: { "1": 135.49 } }, "https://example.test", "2026-12-01T00:00:00Z");
    expect(inflationEquivalent(data, 100, 2024)).toBeUndefined();
  });

  it("does not use an index from the current incomplete calendar year as reference", () => {
    const data = normalizeInflation(response, "https://example.test", "2025-12-01T00:00:00Z");
    expect(inflationEquivalent(data, 100, 2024)?.referenceYear).toBe(2024);
  });
});
