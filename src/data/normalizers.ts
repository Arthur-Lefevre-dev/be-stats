import { z } from "zod";

import {
  type NormalizedObservation,
  normalizedObservationSchema,
} from "./schema";

const jsonStatDimensionSchema = z.object({
  category: z.object({
    index: z.record(z.string(), z.number().int().nonnegative()),
    label: z.record(z.string(), z.string()),
  }),
});

export const jsonStatDatasetSchema = z.object({
  version: z.string(),
  class: z.literal("dataset"),
  label: z.string(),
  source: z.string(),
  updated: z.string(),
  id: z.array(z.string()),
  size: z.array(z.number().int().nonnegative()),
  dimension: z.record(z.string(), jsonStatDimensionSchema),
  value: z.record(z.string(), z.number().nullable()),
  status: z.record(z.string(), z.string()).optional(),
  extension: z.object({ id: z.string() }).passthrough(),
});

export const walstatRowsSchema = z.array(
  z.object({
    ins: z.string(),
    type_entite: z.string(),
    entite: z.string(),
    periode: z.string(),
    valeur: z.string(),
  }),
);

export type JsonStatDataset = z.infer<typeof jsonStatDatasetSchema>;
export type WalstatRow = z.infer<typeof walstatRowsSchema>[number];

export interface EurostatNormalizationResult {
  observations: NormalizedObservation[];
  missingCellCount: number;
}

export interface WalstatSeriesDefinition {
  indicatorId: string;
  apiId: string;
  level: "com" | "provinces";
  entityType: "municipality" | "province";
  flow: "expense" | "revenue" | "debt";
  category: string;
  categoryLabel: string;
  subcategory: string;
}

export interface WalstatNormalizationResult {
  observations: NormalizedObservation[];
  unavailableRows: Array<{ entity: string; year: number; niCode: string }>;
}

function positionCodes(
  dataset: JsonStatDataset,
  dimensionId: string,
): Map<number, string> {
  const dimension = dataset.dimension[dimensionId];

  if (!dimension) {
    throw new Error(`Eurostat response is missing dimension "${dimensionId}".`);
  }

  const result = new Map<number, string>();

  for (const [code, position] of Object.entries(dimension.category.index)) {
    if (result.has(position)) {
      throw new Error(
        `Eurostat dimension "${dimensionId}" has duplicate position ${position}.`,
      );
    }

    result.set(position, code);
  }

  return result;
}

function codeAt(
  codesByPosition: Map<number, string>,
  position: number,
  dimensionId: string,
): string {
  const code = codesByPosition.get(position);

  if (code === undefined) {
    throw new Error(
      `Eurostat dimension "${dimensionId}" has no code at position ${position}.`,
    );
  }

  return code;
}

function categoryLabel(
  dataset: JsonStatDataset,
  dimensionId: string,
  code: string,
): string {
  const label = dataset.dimension[dimensionId]?.category.label[code];

  if (!label) {
    throw new Error(
      `Eurostat dimension "${dimensionId}" has no label for code "${code}".`,
    );
  }

  return label;
}

function coordinatesForFlatIndex(
  flatIndex: number,
  sizes: number[],
): number[] {
  let remainder = flatIndex;
  const coordinates = Array<number>(sizes.length);

  for (let index = sizes.length - 1; index >= 0; index -= 1) {
    const size = sizes[index];

    if (size === undefined || size === 0) {
      throw new Error("Eurostat response contains an empty dimension.");
    }

    coordinates[index] = remainder % size;
    remainder = Math.floor(remainder / size);
  }

  if (remainder !== 0) {
    throw new Error(`Eurostat flat index ${flatIndex} is outside the dataset.`);
  }

  return coordinates;
}

function validateEurostatSlice(
  codesByDimension: Map<string, string>,
  expected: Record<string, string>,
): void {
  for (const [dimension, expectedCode] of Object.entries(expected)) {
    if (codesByDimension.get(dimension) !== expectedCode) {
      throw new Error(
        `Unexpected Eurostat ${dimension} code: expected ${expectedCode}, received ${codesByDimension.get(dimension) ?? "none"}.`,
      );
    }
  }
}

function countMissingCells(dataset: JsonStatDataset): number {
  const totalCells = dataset.size.reduce((product, size) => product * size, 1);
  const populatedCells = Object.values(dataset.value).filter(
    (value) => value !== null,
  ).length;

  return totalCells - populatedCells;
}

export function normalizeEurostatMain(
  dataset: JsonStatDataset,
  sourceUrl: string,
  expectedItem: string | readonly string[],
  flow: "expense" | "revenue" | "balance" | "debt",
): EurostatNormalizationResult {
  if (dataset.id.length !== dataset.size.length) {
    throw new Error("Eurostat dimension IDs and sizes do not match.");
  }

  const codeMaps = new Map(
    dataset.id.map((dimensionId) => [
      dimensionId,
      positionCodes(dataset, dimensionId),
    ]),
  );
  const observations: NormalizedObservation[] = [];

  for (const [flatIndexText, value] of Object.entries(dataset.value)) {
    const flatIndex = Number(flatIndexText);
    const coordinates = coordinatesForFlatIndex(flatIndex, dataset.size);
    const codesByDimension = new Map(
      dataset.id.map((dimensionId, index) => {
        const codeMap = codeMaps.get(dimensionId);
        const position = coordinates[index];

        if (!codeMap || position === undefined) {
          throw new Error(`Invalid Eurostat coordinate for ${dimensionId}.`);
        }

        return [dimensionId, codeAt(codeMap, position, dimensionId)];
      }),
    );

    const item = codesByDimension.get("na_item");
    const expectedItems = typeof expectedItem === "string" ? [expectedItem] : expectedItem;
    if (!item || !expectedItems.includes(item)) {
      throw new Error(`Unexpected Eurostat na_item code: ${item ?? "none"}.`);
    }

    validateEurostatSlice(codesByDimension, {
      freq: "A",
      unit: "MIO_EUR",
      sector: "S13",
      na_item: item,
      geo: "BE",
    });

    if (value === null) {
      continue;
    }

    const timeCode = codesByDimension.get("time");

    if (!timeCode || !/^\d{4}$/.test(timeCode)) {
      throw new Error(`Invalid Eurostat time code "${timeCode ?? ""}".`);
    }

    const label = categoryLabel(dataset, "na_item", item);
    const row = normalizedObservationSchema.parse({
      entityId: "BE",
      entityName: categoryLabel(dataset, "geo", "BE"),
      entityType: "country",
      year: Number(timeCode),
      flow,
      category: item,
      categoryLabel: label,
      amountEUR: value * 1_000_000,
      unit: "EUR",
      source: "eurostat",
      sourceIndicatorId: dataset.extension.id,
      sourceUrl,
      sourceUpdatedAt: dataset.updated,
      accountingBasis: "esa2010",
      statusCode: dataset.status?.[flatIndexText],
    });

    observations.push(row);
  }

  return {
    observations,
    missingCellCount: countMissingCells(dataset),
  };
}

export function normalizeEurostatCofog(
  dataset: JsonStatDataset,
  sourceUrl: string,
): EurostatNormalizationResult {
  if (dataset.id.length !== dataset.size.length) {
    throw new Error("Eurostat dimension IDs and sizes do not match.");
  }

  const codeMaps = new Map(
    dataset.id.map((dimensionId) => [
      dimensionId,
      positionCodes(dataset, dimensionId),
    ]),
  );
  const observations: NormalizedObservation[] = [];

  for (const [flatIndexText, value] of Object.entries(dataset.value)) {
    const coordinates = coordinatesForFlatIndex(
      Number(flatIndexText),
      dataset.size,
    );
    const codesByDimension = new Map(
      dataset.id.map((dimensionId, index) => {
        const codeMap = codeMaps.get(dimensionId);
        const position = coordinates[index];

        if (!codeMap || position === undefined) {
          throw new Error(`Invalid Eurostat coordinate for ${dimensionId}.`);
        }

        return [dimensionId, codeAt(codeMap, position, dimensionId)];
      }),
    );

    validateEurostatSlice(codesByDimension, {
      freq: "A",
      unit: "MIO_EUR",
      sector: "S13",
      na_item: "TE",
      geo: "BE",
    });

    if (value === null) {
      continue;
    }

    const timeCode = codesByDimension.get("time");
    const cofogCode = codesByDimension.get("cofog99");

    if (!timeCode || !/^\d{4}$/.test(timeCode) || !cofogCode) {
      throw new Error("Eurostat COFOG observation has invalid category or year.");
    }

    observations.push(
      normalizedObservationSchema.parse({
        entityId: "BE",
        entityName: categoryLabel(dataset, "geo", "BE"),
        entityType: "country",
        year: Number(timeCode),
        flow: "expense",
        category: cofogCode,
        categoryLabel: categoryLabel(dataset, "cofog99", cofogCode),
        amountEUR: value * 1_000_000,
        unit: "EUR",
        source: "eurostat",
        sourceIndicatorId: dataset.extension.id,
        sourceUrl,
        sourceUpdatedAt: dataset.updated,
        accountingBasis: "esa2010",
        statusCode: dataset.status?.[flatIndexText],
      }),
    );
  }

  return {
    observations,
    missingCellCount: countMissingCells(dataset),
  };
}

export function normalizeWalstatRows(
  input: unknown,
  definition: WalstatSeriesDefinition,
  metadata: { modified: string; unit: string },
  sourceUrl: string,
): WalstatNormalizationResult {
  const rows = walstatRowsSchema.parse(input);

  if (metadata.unit !== "euro(s)/habitant") {
    throw new Error(
      `WalStat indicator ${definition.indicatorId} has unexpected unit "${metadata.unit}".`,
    );
  }

  const observations: NormalizedObservation[] = [];
  const unavailableRows: WalstatNormalizationResult["unavailableRows"] = [];
  const observedKeys = new Set<string>();

  for (const row of rows) {
    const yearMatch = row.periode.match(/\b(19|20)\d{2}\b/);

    if (!yearMatch || !/^\d{5}$/.test(row.ins)) {
      throw new Error(
        `WalStat indicator ${definition.indicatorId} has an invalid entity code or period.`,
      );
    }

    if (row.type_entite !== (definition.level === "com" ? "Commune" : "Province")) {
      throw new Error(
        `WalStat indicator ${definition.indicatorId} returned unexpected entity type "${row.type_entite}".`,
      );
    }

    const year = Number(yearMatch[0]);
    const key = `${row.ins}:${year}`;

    if (observedKeys.has(key)) {
      throw new Error(
        `WalStat indicator ${definition.indicatorId} has duplicate observation ${key}.`,
      );
    }
    observedKeys.add(key);

    if (row.valeur.toLowerCase() === "non disponible") {
      unavailableRows.push({
        entity: row.entite,
        year,
        niCode: row.ins,
      });
      continue;
    }

    if (!/^-?\d+(?:\.\d+)?$/.test(row.valeur)) {
      throw new Error(
        `WalStat indicator ${definition.indicatorId} has an unrecognized value "${row.valeur}".`,
      );
    }

    const perCapitaEUR = Number(row.valeur);

    if (!Number.isFinite(perCapitaEUR)) {
      throw new Error(
        `WalStat indicator ${definition.indicatorId} has a non-finite value.`,
      );
    }

    observations.push(
      normalizedObservationSchema.parse({
        entityId: `BE-WAL-${row.ins}`,
        entityName: row.entite,
        entityType: definition.entityType,
        niCode: row.ins,
        year,
        flow: definition.flow,
        category: definition.category,
        categoryLabel: definition.categoryLabel,
        subcategory: definition.subcategory,
        perCapitaEUR,
        unit: "EUR_PER_CAPITA",
        source: "iweps",
        sourceIndicatorId: definition.indicatorId,
        sourceUrl,
        sourceUpdatedAt: metadata.modified,
        accountingBasis: "local-accounts",
      }),
    );
  }

  return { observations, unavailableRows };
}
