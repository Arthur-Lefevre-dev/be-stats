import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import walloniaMapJson from "../../public/data/wallonia-map.json";
import {
  getMappableBoundaryNiCodes,
  mapBoundaryFeatureCollectionSchema,
  type BoundaryLevel,
  type MapBoundaryFeature,
} from "./map-boundaries";
import {
  walloniaMapDataSchema,
  type WalloniaMapObservation,
} from "./wallonia-map";

export type EntityPageType = "region" | "province" | "commune";

export type EntityDirectoryEntry = {
  type: EntityPageType;
  niCode: string;
  parentNiCode?: string;
  names: MapBoundaryFeature["properties"]["names"];
};

function readGeoJson(fileName: string): unknown {
  const filePath = resolve(process.cwd(), "public", "data", fileName);
  return JSON.parse(readFileSync(filePath, "utf8")) as unknown;
}

const administrativeBoundaries = mapBoundaryFeatureCollectionSchema.parse(
  readGeoJson("belgium-admin-2024.geojson"),
);
const municipalityBoundaries = mapBoundaryFeatureCollectionSchema.parse(
  readGeoJson("belgium-municipalities-2024.geojson"),
);
const walloniaData = walloniaMapDataSchema.parse(walloniaMapJson);

function boundaryLevel(type: EntityPageType): BoundaryLevel {
  return type === "commune" ? "municipality" : type;
}

function collectionFor(type: EntityPageType) {
  return type === "commune"
    ? municipalityBoundaries
    : administrativeBoundaries;
}

const entityDirectory = (["region", "province", "commune"] as const).flatMap(
  (type) =>
    getEntityFeatures(type).map((feature) => ({
      type,
      niCode: feature.properties.niCode,
      parentNiCode: feature.properties.parentNiCode,
      names: feature.properties.names,
    })),
);

export function getEntityFeatures(type: EntityPageType) {
  const collection = collectionFor(type);
  const mappableCodes = getMappableBoundaryNiCodes(
    collection,
    boundaryLevel(type),
  );

  return collection.features.filter(
    (feature) =>
      feature.properties.level === boundaryLevel(type) &&
      mappableCodes.has(feature.properties.niCode),
  );
}

export function getEntityFeature(
  type: EntityPageType,
  niCode: string,
): MapBoundaryFeature | undefined {
  return getEntityFeatures(type).find(
    (feature) => feature.properties.niCode === niCode,
  );
}

export function getEntityStaticParams(type: EntityPageType) {
  return getEntityFeatures(type).map((feature) => ({
    niCode: feature.properties.niCode,
  }));
}

export function getEntityDirectory(): EntityDirectoryEntry[] {
  return entityDirectory;
}

export type EntityFinancePageData = {
  type: EntityPageType;
  feature: MapBoundaryFeature;
  observations: WalloniaMapObservation[];
  comparisonObservations: WalloniaMapObservation[];
  provincePeers: EntityDirectoryEntry[];
  municipalPeers: EntityDirectoryEntry[];
  children: EntityDirectoryEntry[];
  sources: typeof walloniaData.sources;
  retrievedAt: string;
};

export function getEntityFinancePageData(
  type: EntityPageType,
  niCode: string,
): EntityFinancePageData | undefined {
  const feature = getEntityFeature(type, niCode);
  if (!feature) {
    return undefined;
  }

  const entityType = type === "commune" ? "municipality" : "province";
  const observations =
    type === "region"
      ? []
      : walloniaData.observations.filter(
          (observation) =>
            observation.entityType === entityType &&
            observation.niCode === niCode &&
            (type !== "commune" || observation.year === 2024),
        );
  const comparisonObservations =
    type === "commune"
      ? walloniaData.observations.filter(
          (observation) =>
            observation.entityType === "province" &&
            observation.niCode === feature.properties.parentNiCode,
        )
      : walloniaData.observations.filter(
          (observation) => observation.entityType === "province",
        );
  const directory = getEntityDirectory();

  return {
    type,
    feature,
    observations,
    comparisonObservations,
    provincePeers: directory.filter(
      (entry) =>
        entry.type === "province" &&
        walloniaData.observations.some(
          (observation) => observation.niCode === entry.niCode,
        ),
    ),
    municipalPeers:
      type === "commune"
        ? directory.filter(
            (entry) =>
              entry.type === "commune" &&
              entry.parentNiCode === feature.properties.parentNiCode &&
              entry.niCode !== niCode,
          )
        : [],
    children: directory.filter(
      (entry) =>
        entry.parentNiCode === niCode &&
        ((type === "region" && entry.type === "province") ||
          (type === "province" && entry.type === "commune")),
    ),
    sources: walloniaData.sources,
    retrievedAt: walloniaData.generatedAt,
  };
}

