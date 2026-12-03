import { describe, expect, it } from "vitest";
import {
  getEntityDirectory,
  getEntityFeature,
  getEntityFinancePageData,
  getEntityFeatures,
} from "./entity-pages";

describe("entity page data", () => {
  it("provides routes only for validated, mappable boundary codes", () => {
    const directory = getEntityDirectory();
    const communeCodes = new Set(
      directory
        .filter((entry) => entry.type === "commune")
        .map((entry) => entry.niCode),
    );

    expect(getEntityFeatures("region")).toHaveLength(3);
    expect(getEntityFeatures("province")).toHaveLength(10);
    expect(communeCodes.size).toBe(getEntityFeatures("commune").length);
    expect(communeCodes.has("82039")).toBe(false);
    expect(getEntityFeature("commune", "82003")).toBeUndefined();
  });

  it("limits commune pages to the verified boundary year", () => {
    const pageData = getEntityFinancePageData("commune", "25005");
    const parentNiCode = getEntityFeature("commune", "25005")?.properties
      .parentNiCode;

    expect(pageData?.observations.length).toBeGreaterThan(0);
    expect(new Set(pageData?.observations.map(({ year }) => year))).toEqual(
      new Set([2024]),
    );
    expect(pageData?.comparisonObservations.length).toBeGreaterThan(0);
    expect(
      pageData?.comparisonObservations.every(
        ({ niCode }) => niCode === parentNiCode,
      ),
    ).toBe(true);
    expect(
      pageData?.comparisonObservations.some(
        ({ sourceIndicatorId }) => sourceIndicatorId === "811503-1",
      ),
    ).toBe(true);
    expect(pageData?.municipalPeers.length).toBeGreaterThan(0);
    expect(
      pageData?.municipalPeers.every(
        (peer) => peer.parentNiCode === parentNiCode,
      ),
    ).toBe(true);
  });

  it("does not join regional observations by name", () => {
    const pageData = getEntityFinancePageData("region", "03000");

    expect(pageData?.observations).toEqual([]);
    expect(getEntityFinancePageData("province", "99999")).toBeUndefined();
  });
});
