import { describe, expect, it } from "vitest";
import {
  getMappableBoundaryNiCodes,
  mapBoundaryFeatureCollectionSchema,
} from "./map-boundaries";

describe("getMappableBoundaryNiCodes", () => {
  it("excludes dated municipality codes even when an older shape exists", () => {
    const boundaries = mapBoundaryFeatureCollectionSchema.parse({
      type: "FeatureCollection",
      features: ["82003", "82005", "25005"].map((niCode) => ({
        type: "Feature",
        properties: {
          level: "municipality",
          code: `BE_${niCode}`,
          niCode,
          names: { fr: "Test" },
        },
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 0],
            ],
          ],
        },
      })),
      unmappedNiCodes: ["82003", "82005", "82039"],
    });

    expect(getMappableBoundaryNiCodes(boundaries, "municipality")).toEqual(
      new Set(["25005"]),
    );
    expect(getMappableBoundaryNiCodes(boundaries, "province")).toEqual(
      new Set(),
    );
  });
});
