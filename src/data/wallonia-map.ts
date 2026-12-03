import { z } from "zod";
import type { NormalizedDataset, NormalizedObservation } from "./schema";

const mapIndicatorIds = [
  "811500-1",
  "811501-1",
  "811502-1",
  "811503-1",
  "811506-0",
] as const;

const mapSourceSchema = z.object({
  datasetId: z.string().min(1),
  publisher: z.string().min(1),
  label: z.string().min(1),
  sourceUrl: z.url(),
  sourceUpdatedAt: z.string().min(1),
  retrievedAt: z.iso.datetime(),
});

const mapObservationSchema = z.object({
  niCode: z.string().regex(/^\d{5}$/),
  entityType: z.enum(["province", "municipality"]),
  year: z.number().int(),
  sourceIndicatorId: z.enum(mapIndicatorIds),
  amountEURPerCapita: z.number().finite(),
});

export const walloniaMapDataSchema = z.object({
  schemaVersion: z.literal(1),
  generatedAt: z.iso.datetime(),
  years: z.array(z.number().int()).min(1),
  sources: z.record(z.string(), mapSourceSchema),
  observations: z.array(mapObservationSchema),
});

export type WalloniaMapData = z.infer<typeof walloniaMapDataSchema>;
export type WalloniaMapObservation = WalloniaMapData["observations"][number];
export type WalloniaMapSource = WalloniaMapData["sources"][string];

export function splitMapObservationsByGeometry(
  observations: WalloniaMapObservation[],
  geometryNiCodes: ReadonlySet<string>,
): {
  mapped: WalloniaMapObservation[];
  unmappedNiCodes: string[];
} {
  const mapped: WalloniaMapObservation[] = [];
  const unmappedNiCodes = new Set<string>();

  for (const observation of observations) {
    if (geometryNiCodes.has(observation.niCode)) {
      mapped.push(observation);
    } else {
      unmappedNiCodes.add(observation.niCode);
    }
  }

  return {
    mapped,
    unmappedNiCodes: [...unmappedNiCodes].sort(),
  };
}

export function createWalloniaMapData(
  dataset: NormalizedDataset,
): WalloniaMapData {
  const indicatorIds = new Set<string>(mapIndicatorIds);
  const observations = dataset.observations.flatMap((observation) => {
    const indicatorId = observation.sourceIndicatorId;
    if (!indicatorId || !indicatorIds.has(indicatorId)) {
      return [];
    }

    return [toMapObservation(observation, indicatorId)];
  });

  if (observations.length === 0) {
    throw new Error("No validated Wallonia local-finance observations exist.");
  }

  const sources: WalloniaMapData["sources"] = {};
  for (const indicatorId of mapIndicatorIds) {
    const source = dataset.sources.find(
      (candidate) => candidate.datasetId === indicatorId,
    );
    if (!source) {
      throw new Error(`Missing WalStat source metadata for ${indicatorId}.`);
    }

    sources[indicatorId] = {
      datasetId: source.datasetId,
      publisher: source.publisher,
      label: source.label,
      sourceUrl: source.sourceUrl,
      sourceUpdatedAt: source.sourceUpdatedAt,
      retrievedAt: source.retrievedAt,
    };
  }

  const years = [...new Set(observations.map(({ year }) => year))].sort(
    (left, right) => left - right,
  );

  return walloniaMapDataSchema.parse({
    schemaVersion: 1,
    generatedAt: dataset.generatedAt,
    years,
    sources,
    observations: observations.sort(
      (left, right) =>
        left.year - right.year ||
        left.niCode.localeCompare(right.niCode) ||
        left.sourceIndicatorId.localeCompare(right.sourceIndicatorId),
    ),
  });
}

function toMapObservation(
  observation: NormalizedObservation,
  indicatorId: string,
): WalloniaMapObservation {
  if (
    observation.source !== "iweps" ||
    (observation.entityType !== "province" &&
      observation.entityType !== "municipality") ||
    !observation.niCode ||
    observation.perCapitaEUR === undefined
  ) {
    throw new Error(
      `Invalid local map observation for ${indicatorId}/${observation.year}/${observation.entityId}.`,
    );
  }

  const parsed = mapObservationSchema.parse({
    niCode: observation.niCode,
    entityType: observation.entityType,
    year: observation.year,
    sourceIndicatorId: indicatorId,
    amountEURPerCapita: observation.perCapitaEUR,
  });

  return parsed;
}
