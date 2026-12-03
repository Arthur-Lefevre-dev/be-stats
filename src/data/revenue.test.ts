import { describe, expect, it } from "vitest";
import revenueJson from "../../public/data/revenue.json";
import nationalJson from "../../public/data/national.json";
import nl from "../../messages/nl.json";
import { revenueChildren, revenueCodes, revenueDataSchema } from "./revenue";

describe("revenue breakdown", () => {
  const data = revenueDataSchema.parse(revenueJson);

  it("contains the published top-level transactions for 1995 and 2024 without double-counting", () => {
    for (const year of [1995, 2024]) {
      const values = revenueChildren.TR.map((code) =>
        data.observations.find((item) => item.category === code && item.year === year)?.amountEUR,
      );
      expect(values.every((value) => value !== undefined)).toBe(true);
      const total = nationalJson.observations.find((item) => item.year === year && item.category === "TR")?.amountEUR;
      expect(total).toBeDefined();
      if (total === undefined) throw new Error(`Missing national revenue for ${year}`);
      expect(Math.abs(values.reduce<number>((sum, value) => sum + (value ?? 0), 0) - total)).toBeLessThanOrEqual(400_000);
    }
  });

  it("retains negative observations and provides labels for every displayed code", () => {
    expect(data.observations.some(({ amountEUR }) => amountEUR < 0)).toBe(true);
    for (const code of revenueCodes) {
      expect(data.labels[code]).toBeDefined();
      expect(nl.revenueLabelsNl[code as keyof typeof nl.revenueLabelsNl]).toBeTruthy();
    }
  });
});
