import { z } from "zod";

const positionSchema = z.tuple([z.number().finite(), z.number().finite()]);
const ringSchema = z.array(positionSchema).min(4);
const polygonGeometrySchema = z.object({
  type: z.literal("Polygon"),
  coordinates: z.array(ringSchema).min(1),
});
const multiPolygonGeometrySchema = z.object({
  type: z.literal("MultiPolygon"),
  coordinates: z.array(z.array(ringSchema).min(1)).min(1),
});

export const boundaryLevelSchema = z.enum([
  "region",
  "province",
  "municipality",
]);

export const mapBoundaryFeatureSchema = z.object({
  type: z.literal("Feature"),
  properties: z.object({
    level: boundaryLevelSchema,
    code: z.string().min(1),
    niCode: z.string().regex(/^\d{5}$/),
    parentNiCode: z.string().regex(/^\d{5}$/).optional(),
    names: z.object({
      fr: z.string().min(1).optional(),
      nl: z.string().min(1).optional(),
      en: z.string().min(1).optional(),
      de: z.string().min(1).optional(),
    }),
    sourceName: z.string().min(1).optional(),
  }),
  geometry: z.discriminatedUnion("type", [
    polygonGeometrySchema,
    multiPolygonGeometrySchema,
  ]),
});

export const mapBoundaryFeatureCollectionSchema = z.object({
  type: z.literal("FeatureCollection"),
  features: z.array(mapBoundaryFeatureSchema).min(1),
  unmappedNiCodes: z.array(z.string().regex(/^\d{5}$/)).optional(),
});

export type BoundaryLevel = z.infer<typeof boundaryLevelSchema>;
export type MapBoundaryFeature = z.infer<typeof mapBoundaryFeatureSchema>;
export type MapBoundaryFeatureCollection = z.infer<
  typeof mapBoundaryFeatureCollectionSchema
>;

export function getMappableBoundaryNiCodes(
  boundaries: MapBoundaryFeatureCollection,
  level: BoundaryLevel,
): Set<string> {
  const excludedNiCodes = new Set(boundaries.unmappedNiCodes ?? []);
  return new Set(
    boundaries.features
      .filter(
        (feature) =>
          feature.properties.level === level &&
          !excludedNiCodes.has(feature.properties.niCode),
      )
      .map((feature) => feature.properties.niCode),
  );
}
