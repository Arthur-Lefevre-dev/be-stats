import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { unzipSync } from "fflate";
import { normalizedDatasetSchema } from "../src/data/schema";
import {
  mapBoundaryFeatureCollectionSchema,
  mapBoundaryFeatureSchema,
  type MapBoundaryFeature,
  type MapBoundaryFeatureCollection,
} from "../src/data/map-boundaries";
import { readGeoJsonFeatures } from "./geojson-stream";

const NUTS_URL =
  "https://gisco-services.ec.europa.eu/distribution/v2/nuts/geojson/NUTS_RG_01M_2024_4326.geojson";
const LAU_URL =
  "https://gisco-services.ec.europa.eu/distribution/v2/lau/geojson/LAU_RG_01M_2024_4326.geojson";
const STATBEL_CROSSWALK_URL =
  "https://statbel.fgov.be/sites/default/files/files/opendata/Nuts/TU_COM_NUTS-2027_LAU-2025.zip";
const REQUEST_TIMEOUT_MS = 10 * 60 * 1000;
const SIMPLIFICATION_TOLERANCE = 0.00015;

type CrosswalkRow = {
  code: string;
  niCode?: string;
  names: {
    fr: string;
    nl: string;
    en: string;
    de: string;
  };
  parentCode: string;
  level: number;
  validFrom: string;
  validUntil: string;
};

type Coordinate = [number, number];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function propertyString(
  properties: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = properties[key];
  return typeof value === "string" ? value : undefined;
}

function propertyNumber(
  properties: Record<string, unknown>,
  key: string,
): number | undefined {
  const value = properties[key];
  return typeof value === "number" ? value : undefined;
}

function parsePosition(value: unknown): Coordinate {
  if (
    !Array.isArray(value) ||
    value.length !== 2 ||
    typeof value[0] !== "number" ||
    typeof value[1] !== "number" ||
    !Number.isFinite(value[0]) ||
    !Number.isFinite(value[1])
  ) {
    throw new Error("GISCO geometry contains an unexpected coordinate.");
  }

  return [value[0], value[1]];
}

function squaredDistanceToSegment(
  point: Coordinate,
  start: Coordinate,
  end: Coordinate,
): number {
  const deltaX = end[0] - start[0];
  const deltaY = end[1] - start[1];
  const lengthSquared = deltaX * deltaX + deltaY * deltaY;
  if (lengthSquared === 0) {
    const distanceX = point[0] - start[0];
    const distanceY = point[1] - start[1];
    return distanceX * distanceX + distanceY * distanceY;
  }

  const projection = Math.max(
    0,
    Math.min(
      1,
      ((point[0] - start[0]) * deltaX +
        (point[1] - start[1]) * deltaY) /
        lengthSquared,
    ),
  );
  const closestX = start[0] + projection * deltaX;
  const closestY = start[1] + projection * deltaY;
  const distanceX = point[0] - closestX;
  const distanceY = point[1] - closestY;
  return distanceX * distanceX + distanceY * distanceY;
}

function simplifyRing(input: unknown): Coordinate[] {
  if (!Array.isArray(input)) {
    throw new Error("GISCO polygon ring is not an array.");
  }

  const coordinates = input.map(parsePosition);
  if (coordinates.length < 4) {
    throw new Error("GISCO polygon ring contains fewer than four positions.");
  }

  const firstCoordinate = coordinates[0];
  const closingCoordinate = coordinates[coordinates.length - 1];
  if (
    !firstCoordinate ||
    !closingCoordinate ||
    firstCoordinate[0] !== closingCoordinate[0] ||
    firstCoordinate[1] !== closingCoordinate[1]
  ) {
    throw new Error("GISCO polygon ring is not closed.");
  }

  const openRing = coordinates.slice(0, -1);
  const first = openRing[0];
  const last = openRing[openRing.length - 1];
  if (!first || !last) {
    throw new Error("GISCO polygon ring is empty.");
  }

  const keep = new Set([0, openRing.length - 1]);
  const stack: Array<[number, number]> = [[0, openRing.length - 1]];
  const toleranceSquared =
    SIMPLIFICATION_TOLERANCE * SIMPLIFICATION_TOLERANCE;

  while (stack.length > 0) {
    const segment = stack.pop();
    if (!segment) {
      continue;
    }

    const [startIndex, endIndex] = segment;
    const start = openRing[startIndex];
    const end = openRing[endIndex];
    if (!start || !end) {
      throw new Error("GISCO polygon ring has an invalid segment.");
    }

    let farthestIndex = -1;
    let farthestDistance = toleranceSquared;
    for (let index = startIndex + 1; index < endIndex; index += 1) {
      const point = openRing[index];
      if (!point) {
        continue;
      }
      const distance = squaredDistanceToSegment(point, start, end);
      if (distance > farthestDistance) {
        farthestDistance = distance;
        farthestIndex = index;
      }
    }

    if (farthestIndex >= 0) {
      keep.add(farthestIndex);
      stack.push([startIndex, farthestIndex], [farthestIndex, endIndex]);
    }
  }

  let simplified = [...keep]
    .sort((left, right) => left - right)
    .flatMap((index) => {
      const position = openRing[index];
      return position ? [[position[0], position[1]] as Coordinate] : [];
    });

  if (simplified.length < 3) {
    simplified = openRing;
  }

  for (const position of simplified) {
    position[0] = Number(position[0].toFixed(5));
    position[1] = Number(position[1].toFixed(5));
  }

  const firstPosition = simplified[0];
  if (!firstPosition) {
    throw new Error("Simplified GISCO ring is empty.");
  }
  return [...simplified, [firstPosition[0], firstPosition[1]]];
}

function simplifyGeometry(value: unknown): unknown {
  if (!isRecord(value) || !Array.isArray(value.coordinates)) {
    throw new Error("GISCO feature has an unsupported geometry.");
  }

  if (value.type === "Polygon") {
    return {
      type: "Polygon",
      coordinates: value.coordinates.map(simplifyRing),
    };
  }

  if (value.type === "MultiPolygon") {
    return {
      type: "MultiPolygon",
      coordinates: value.coordinates.map((polygon) => {
        if (!Array.isArray(polygon)) {
          throw new Error("GISCO multipolygon contains an invalid polygon.");
        }
        return polygon.map(simplifyRing);
      }),
    };
  }

  throw new Error("GISCO feature is not a polygon or multipolygon.");
}

function parseDate(value: string): string {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) {
    throw new Error(`Unexpected Statbel validity date "${value}".`);
  }
  return `${match[3]}-${match[2]}-${match[1]}`;
}

function parseCrosswalkRow(
  values: string[],
  columns: Map<string, number>,
): CrosswalkRow {
  const field = (name: string) => {
    const index = columns.get(name);
    const value = index === undefined ? undefined : values[index];
    if (!value) {
      throw new Error(`Statbel crosswalk is missing the ${name} value.`);
    }
    return value.trim();
  };

  return {
    code: field("CD_LAU"),
    niCode:
      field("CD_MUNTY_REFNIS") === "-"
        ? undefined
        : field("CD_MUNTY_REFNIS"),
    names: {
      de: field("TX_DESCR_DE"),
      en: field("TX_DESCR_EN"),
      fr: field("TX_DESCR_FR"),
      nl: field("TX_DESCR_NL"),
    },
    parentCode: field("CD_LVL_SUP"),
    level: Number(field("CD_LVL")),
    validFrom: parseDate(field("DT_VLDT_STRT")),
    validUntil: parseDate(field("DT_VLDT_STOP")),
  };
}

async function fetchCrosswalk(): Promise<CrosswalkRow[]> {
  const response = await fetch(STATBEL_CROSSWALK_URL, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(
      `Statbel crosswalk request failed with HTTP ${response.status}.`,
    );
  }

  const archive = unzipSync(new Uint8Array(await response.arrayBuffer()));
  const fileName = Object.keys(archive).find((name) =>
    name.endsWith("TU_COM_NUTS-2027_LAU-2025.txt"),
  );
  const file = fileName ? archive[fileName] : undefined;
  if (!file) {
    throw new Error("Statbel crosswalk archive has no expected text file.");
  }

  const lines = new TextDecoder("windows-1252")
    .decode(file)
    .split(/\r?\n/)
    .filter((line) => line.length > 0);
  const header = lines.shift();
  if (!header) {
    throw new Error("Statbel crosswalk text file is empty.");
  }

  const columns = new Map(
    header.split("|").map((column, index) => [column.trim(), index]),
  );
  const requiredColumns = [
    "CD_LAU",
    "CD_MUNTY_REFNIS",
    "TX_DESCR_DE",
    "TX_DESCR_EN",
    "TX_DESCR_FR",
    "TX_DESCR_NL",
    "DT_VLDT_STRT",
    "DT_VLDT_STOP",
    "CD_LVL_SUP",
    "CD_LVL",
  ];
  for (const column of requiredColumns) {
    if (!columns.has(column)) {
      throw new Error(`Statbel crosswalk has no ${column} column.`);
    }
  }

  const rows = new Map<string, CrosswalkRow>();
  for (const line of lines) {
    const values = line.split("|");
    const parsed = parseCrosswalkRow(values, columns);
    if (
      parsed.validFrom > "2024-12-31" ||
      parsed.validUntil < "2024-01-01"
    ) {
      continue;
    }
    if (
      (parsed.niCode !== undefined && !/^\d{5}$/.test(parsed.niCode)) ||
      !Number.isInteger(parsed.level)
    ) {
      throw new Error(
        `Statbel crosswalk has an invalid NIS code or level for ${parsed.code}.`,
      );
    }

    if (rows.has(parsed.code)) {
      throw new Error(
        `Statbel crosswalk has multiple active rows for ${parsed.code}.`,
      );
    }
    rows.set(parsed.code, parsed);
  }

  return [...rows.values()];
}

function getProvinceNiCode(
  row: CrosswalkRow,
  crosswalkByCode: Map<string, CrosswalkRow>,
): string | undefined {
  let parentCode = row.parentCode;
  const visited = new Set<string>();

  while (parentCode !== "-") {
    if (visited.has(parentCode)) {
      throw new Error(`Statbel crosswalk parent cycle at ${parentCode}.`);
    }
    visited.add(parentCode);

    const parent = crosswalkByCode.get(parentCode);
    if (!parent) {
      return undefined;
    }
    if (parent.level === 2) {
      return parent.niCode;
    }
    parentCode = parent.parentCode;
  }

  return undefined;
}

function sourceFeatureParts(
  value: unknown,
): { properties: Record<string, unknown>; geometry: unknown } {
  if (!isRecord(value) || value.type !== "Feature") {
    throw new Error("GISCO features array contains a non-Feature object.");
  }
  if (!isRecord(value.properties) || !value.geometry) {
    throw new Error("GISCO feature has no properties or geometry.");
  }
  return { properties: value.properties, geometry: value.geometry };
}

function makeBoundaryFeature(
  input: {
    level: "region" | "province" | "municipality";
    code: string;
    niCode: string;
    parentNiCode?: string;
    names?: CrosswalkRow["names"];
    sourceName?: string;
  },
  geometry: unknown,
): MapBoundaryFeature {
  return mapBoundaryFeatureSchema.parse({
    type: "Feature",
    properties: input,
    geometry: simplifyGeometry(geometry),
  });
}

async function fetchGeoJsonFeatures(url: string): Promise<AsyncGenerator<unknown>> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`GISCO request failed with HTTP ${response.status}: ${url}`);
  }
  if (!response.headers.get("content-type")?.includes("geo+json")) {
    throw new Error(`GISCO returned a non-GeoJSON content type: ${url}`);
  }
  if (!response.body) {
    throw new Error(`GISCO returned no response body: ${url}`);
  }
  return readGeoJsonFeatures(response.body);
}

async function buildAdminBoundaries(
  crosswalkByCode: Map<string, CrosswalkRow>,
): Promise<MapBoundaryFeature[]> {
  const features: MapBoundaryFeature[] = [];

  for await (const sourceFeature of await fetchGeoJsonFeatures(NUTS_URL)) {
    const { properties, geometry } = sourceFeatureParts(sourceFeature);
    if (propertyString(properties, "CNTR_CODE") !== "BE") {
      continue;
    }

    const code = propertyString(properties, "NUTS_ID");
    const levelCode = propertyNumber(properties, "LEVL_CODE");
    if (!code || (levelCode !== 1 && levelCode !== 2)) {
      continue;
    }

    const row = crosswalkByCode.get(code);
    if (
      !row ||
      !row.niCode ||
      (row.level !== 1 && row.level !== 2)
    ) {
      continue;
    }
    const parentNiCode = crosswalkByCode.get(row.parentCode)?.niCode;

    features.push(
      makeBoundaryFeature(
        {
          level: row.level === 1 ? "region" : "province",
          code,
          niCode: row.niCode,
          ...(parentNiCode ? { parentNiCode } : {}),
          names: row.names,
        },
        geometry,
      ),
    );
  }

  const regions = features.filter(
    (feature) => feature.properties.level === "region",
  );
  const provinces = features.filter(
    (feature) => feature.properties.level === "province",
  );
  if (regions.length !== 3 || provinces.length !== 10) {
    throw new Error(
      `GISCO NUTS coverage mismatch: found ${regions.length} regions and ${provinces.length} provinces.`,
    );
  }

  return features;
}

async function buildMunicipalityBoundaries(
  crosswalkByCode: Map<string, CrosswalkRow>,
): Promise<MapBoundaryFeature[]> {
  const rowsByNiCode = new Map(
    [...crosswalkByCode.values()]
      .filter((row): row is CrosswalkRow & { niCode: string } =>
        Boolean(row.niCode),
      )
      .map((row) => [row.niCode, row]),
  );
  const features: MapBoundaryFeature[] = [];

  for await (const sourceFeature of await fetchGeoJsonFeatures(LAU_URL)) {
    const { properties, geometry } = sourceFeatureParts(sourceFeature);
    if (propertyString(properties, "CNTR_CODE") !== "BE") {
      continue;
    }

    const giscoId = propertyString(properties, "GISCO_ID");
    const sourceName = propertyString(properties, "LAU_NAME");
    const year = propertyNumber(properties, "YEAR");
    const match = giscoId ? /^BE_(\d{5})$/.exec(giscoId) : null;
    if (!giscoId || !match || year !== 2024 || !sourceName) {
      throw new Error(
        `GISCO municipality feature has an unexpected code, year, or name: ${giscoId ?? "missing id"}.`,
      );
    }

    const niCode = match[1];
    if (!niCode) {
      throw new Error(`GISCO municipality ${giscoId} has no NIS code.`);
    }
    const row = rowsByNiCode.get(niCode);
    const parentNiCode = row
      ? getProvinceNiCode(row, crosswalkByCode)
      : undefined;
    features.push(
      makeBoundaryFeature(
        {
          level: "municipality",
          code: giscoId,
          niCode,
          ...(parentNiCode ? { parentNiCode } : {}),
          ...(row ? { names: row.names } : {}),
          sourceName,
        },
        geometry,
      ),
    );
  }

  if (features.length < 500) {
    throw new Error(
      `GISCO municipality coverage is unexpectedly small: ${features.length}.`,
    );
  }

  return features;
}

function assertFinanceCoverage(
  featureCollection: MapBoundaryFeatureCollection,
  dataset: ReturnType<typeof normalizedDatasetSchema.parse>,
  unstableMunicipalityCodes: ReadonlySet<string>,
): string[] {
  const municipalityCodes = new Set(
    featureCollection.features
      .filter((feature) => feature.properties.level === "municipality")
      .map((feature) => feature.properties.niCode),
  );
  const provinceCodes = new Set(
    featureCollection.features
      .filter((feature) => feature.properties.level === "province")
      .map((feature) => feature.properties.niCode),
  );

  const unmappedMunicipalityCodes = new Set<string>();
  const unmappedProvinceCodes = new Set<string>();

  for (const observation of dataset.observations) {
    if (observation.year !== 2024 || !observation.niCode) {
      continue;
    }
    if (
      observation.entityType === "municipality" &&
      (!municipalityCodes.has(observation.niCode) ||
        unstableMunicipalityCodes.has(observation.niCode))
    ) {
      unmappedMunicipalityCodes.add(observation.niCode);
    }
    if (
      observation.entityType === "province" &&
      !provinceCodes.has(observation.niCode)
    ) {
      unmappedProvinceCodes.add(observation.niCode);
    }
  }

  if (unmappedProvinceCodes.size > 0) {
    throw new Error(
      `2024 province observations have no GISCO NUTS geometry: ${[...unmappedProvinceCodes].join(", ")}.`,
    );
  }

  return [...unmappedMunicipalityCodes].sort();
}

function getUnstableMunicipalityCodes(
  crosswalkRows: CrosswalkRow[],
): Set<string> {
  return new Set(
    crosswalkRows
      .filter(
        (row) =>
          row.level === 4 &&
          row.niCode &&
          (row.validFrom > "2024-01-01" || row.validUntil < "2024-12-31"),
      )
      .map((row) => row.niCode)
      .filter((niCode): niCode is string => niCode !== undefined),
  );
}

async function writeJsonAtomically(
  path: string,
  value: unknown,
): Promise<void> {
  const temporaryPath = `${path}.${process.pid}.tmp`;
  await writeFile(temporaryPath, JSON.stringify(value));
  await rename(temporaryPath, path);
}

async function updateMapGeometry(): Promise<void> {
  const outputDirectory = resolve(process.cwd(), "public", "data");
  await mkdir(outputDirectory, { recursive: true });

  const [crosswalkRows, localJson] = await Promise.all([
    fetchCrosswalk(),
    readFile(resolve(outputDirectory, "wallonia-local.json"), "utf8"),
  ]);
  const crosswalkByCode = new Map(
    crosswalkRows.map((row) => [row.code, row]),
  );
  const localDataset = normalizedDatasetSchema.parse(JSON.parse(localJson));

  const adminFeatures = await buildAdminBoundaries(crosswalkByCode);
  const municipalityFeatures =
    await buildMunicipalityBoundaries(crosswalkByCode);
  const adminBoundaries = mapBoundaryFeatureCollectionSchema.parse({
    type: "FeatureCollection",
    features: adminFeatures,
  });
  const unmappedMunicipalityCodes = assertFinanceCoverage(
    {
      type: "FeatureCollection",
      features: [...adminFeatures, ...municipalityFeatures],
    },
    localDataset,
    getUnstableMunicipalityCodes(crosswalkRows),
  );
  const municipalityBoundaries = mapBoundaryFeatureCollectionSchema.parse({
    type: "FeatureCollection",
    features: municipalityFeatures,
    unmappedNiCodes: unmappedMunicipalityCodes,
  });

  const adminPath = resolve(outputDirectory, "belgium-admin-2024.geojson");
  const municipalityPath = resolve(
    outputDirectory,
    "belgium-municipalities-2024.geojson",
  );
  await Promise.all([
    writeJsonAtomically(adminPath, adminBoundaries),
    writeJsonAtomically(municipalityPath, municipalityBoundaries),
  ]);

  console.info(
    `Updated map boundaries: ${adminFeatures.length} regional/provincial and ${municipalityFeatures.length} municipal features.`,
  );
  if (unmappedMunicipalityCodes.length > 0) {
    console.warn(
      `Finance observations with missing geometry or an unstable full-year 2024 scope were excluded: ${unmappedMunicipalityCodes.join(", ")}.`,
    );
  }
}

updateMapGeometry().catch((error: unknown) => {
  console.error(
    `Map geometry update failed: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exitCode = 1;
});
