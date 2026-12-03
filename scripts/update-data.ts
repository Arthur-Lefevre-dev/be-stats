import { mkdir, rename, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import {
  jsonStatDatasetSchema,
  normalizeEurostatCofog,
  normalizeEurostatMain,
  normalizeWalstatRows,
  walstatRowsSchema,
  type EurostatNormalizationResult,
  type WalstatSeriesDefinition,
} from "../src/data/normalizers";
import {
  dataUpdateReportSchema,
  normalizedDatasetSchema,
  type DataUpdateReport,
  type NormalizedObservation,
  type NormalizedDataset,
  type SourceMetadata,
} from "../src/data/schema";
import {
  buildReferenceTables,
  type CategoryLabelsByCode,
} from "../src/data/references";
import { parseWalstatCatalog } from "../src/data/walstat-catalog";
import { createWalloniaMapData } from "../src/data/wallonia-map";
import { fetchInflation } from "./inflation-source";
import { fetchFederalBudget } from "./federal-budget-source";
import { fetchRevenue } from "./revenue-source";

const EUROSTAT_API =
  "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data";
const WALSTAT_API = "https://opendata.iweps.be/api/data/json";
const WALSTAT_CATALOG = "https://opendata.iweps.be/statdcat-ap/walstat";
const REQUEST_TIMEOUT_MS = 60_000;

interface EurostatRequest {
  dataset: string;
  item: "TR" | "TE" | "B9" | "GD";
  flow: "expense" | "revenue" | "balance" | "debt";
}

interface EurostatResult {
  observations: NormalizedObservation[];
  source: SourceMetadata;
  missingCellCount: number;
}

interface WalstatResult {
  observations: NormalizedObservation[];
  source: SourceMetadata;
  unavailableRows: Array<{ entity: string; year: number; niCode: string }>;
}

const eurostatRequests: EurostatRequest[] = [
  { dataset: "gov_10a_main", item: "TR", flow: "revenue" },
  { dataset: "gov_10a_main", item: "TE", flow: "expense" },
  { dataset: "gov_10a_main", item: "B9", flow: "balance" },
  { dataset: "gov_10dd_edpt1", item: "GD", flow: "debt" },
];

const walstatSeries: WalstatSeriesDefinition[] = [
  {
    indicatorId: "811500-1",
    apiId: "811500_1",
    level: "com",
    entityType: "municipality",
    flow: "revenue",
    category: "revenue",
    categoryLabel: "Recettes communales",
    subcategory: "ordinary",
  },
  {
    indicatorId: "811501-1",
    apiId: "811501_1",
    level: "com",
    entityType: "municipality",
    flow: "expense",
    category: "expense",
    categoryLabel: "Dépenses communales",
    subcategory: "ordinary",
  },
  {
    indicatorId: "811502-1",
    apiId: "811502_1",
    level: "provinces",
    entityType: "province",
    flow: "revenue",
    category: "revenue",
    categoryLabel: "Recettes provinciales",
    subcategory: "ordinary",
  },
  {
    indicatorId: "811503-1",
    apiId: "811503_1",
    level: "provinces",
    entityType: "province",
    flow: "expense",
    category: "expense",
    categoryLabel: "Dépenses provinciales",
    subcategory: "ordinary",
  },
  {
    indicatorId: "811506-0",
    apiId: "811506_0",
    level: "com",
    entityType: "municipality",
    flow: "debt",
    category: "debt",
    categoryLabel: "Dette communale",
    subcategory: "global",
  },
];

const errors: DataUpdateReport["errors"] = [];
const warnings: DataUpdateReport["warnings"] = [];

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function capture<T>(
  source: string,
  operation: () => Promise<T>,
): Promise<T | undefined> {
  try {
    return await operation();
  } catch (error) {
    errors.push({ source, message: errorMessage(error) });
    return undefined;
  }
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { Accept: "application/rdf+xml, application/json" },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${response.statusText} for ${url}`);
  }

  return response.text();
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${response.statusText} for ${url}`);
  }

  return response.json();
}

function eurostatUrl(dataset: string, item: string): string {
  const url = new URL(`${EUROSTAT_API}/${dataset}`);
  url.search = new URLSearchParams({
    geo: "BE",
    freq: "A",
    unit: "MIO_EUR",
    na_item: item,
    sector: "S13",
    sinceTimePeriod: "1995",
    lang: "FR",
  }).toString();

  return url.toString();
}

async function fetchEurostat(
  request: EurostatRequest,
  retrievedAt: string,
): Promise<EurostatResult> {
  const url = eurostatUrl(request.dataset, request.item);
  const raw = await fetchJson(url);
  const dataset = jsonStatDatasetSchema.parse(raw);
  const expectedDatasetId =
    request.dataset === "gov_10a_main" ? "GOV_10A_MAIN" : "GOV_10DD_EDPT1";

  if (dataset.extension.id !== expectedDatasetId) {
    throw new Error(
      `Expected Eurostat dataset ${expectedDatasetId}, received ${dataset.extension.id}.`,
    );
  }

  const normalized = normalizeEurostatMain(
    dataset,
    url,
    request.item,
    request.flow,
  );

  return {
    observations: normalized.observations,
    source: {
      datasetId: `${request.dataset}:${request.item}`,
      publisher: "Eurostat",
      label: dataset.label,
      sourceUrl: url,
      retrievedAt,
      sourceUpdatedAt: dataset.updated,
      recordCount: normalized.observations.length,
    },
    missingCellCount: normalized.missingCellCount,
  };
}

async function fetchEurostatCofog(
  retrievedAt: string,
): Promise<EurostatResult> {
  const url = new URL(`${EUROSTAT_API}/gov_10a_exp`);
  url.search = new URLSearchParams({
    geo: "BE",
    freq: "A",
    unit: "MIO_EUR",
    na_item: "TE",
    sector: "S13",
    sinceTimePeriod: "1995",
    lang: "FR",
  }).toString();
  const sourceUrl = url.toString();
  const raw = await fetchJson(sourceUrl);
  const dataset = jsonStatDatasetSchema.parse(raw);

  if (dataset.extension.id !== "GOV_10A_EXP") {
    throw new Error(
      `Expected Eurostat dataset GOV_10A_EXP, received ${dataset.extension.id}.`,
    );
  }

  const normalized = normalizeEurostatCofog(dataset, sourceUrl);

  return {
    observations: normalized.observations,
    source: {
      datasetId: "gov_10a_exp:COFOG",
      publisher: "Eurostat",
      label: dataset.label,
      sourceUrl,
      retrievedAt,
      sourceUpdatedAt: dataset.updated,
      recordCount: normalized.observations.length,
    },
    missingCellCount: normalized.missingCellCount,
  };
}

async function fetchEurostatCofogLabels(
  language: "EN" | "DE",
): Promise<Record<string, string>> {
  const url = new URL(`${EUROSTAT_API}/gov_10a_exp`);
  url.search = new URLSearchParams({
    geo: "BE",
    freq: "A",
    unit: "MIO_EUR",
    na_item: "TE",
    sector: "S13",
    sinceTimePeriod: "2024",
    lang: language,
  }).toString();

  const dataset = jsonStatDatasetSchema.parse(await fetchJson(url.toString()));

  if (dataset.extension.id !== "GOV_10A_EXP") {
    throw new Error(
      `Expected Eurostat dataset GOV_10A_EXP for ${language}, received ${dataset.extension.id}.`,
    );
  }

  const labels = dataset.dimension.cofog99?.category.label;

  if (
    !labels ||
    !labels.TOTAL ||
    !labels.GF01 ||
    !labels.GF0101 ||
    !labels.GF10 ||
    !labels.GF1001
  ) {
    throw new Error(
      `Eurostat COFOG response has incomplete ${language} category labels.`,
    );
  }

  return labels;
}

function mergeCofogLabels(
  english: Record<string, string>,
  german: Record<string, string>,
): CategoryLabelsByCode {
  const result: CategoryLabelsByCode = {};

  for (const [code, label] of Object.entries(english)) {
    result[code] = { en: label };
  }

  for (const [code, label] of Object.entries(german)) {
    result[code] = { ...result[code], de: label };
  }

  return result;
}

async function fetchWalstat(
  definition: WalstatSeriesDefinition,
  catalog: string,
  retrievedAt: string,
): Promise<WalstatResult> {
  const metadata = parseWalstatCatalog(catalog, definition.indicatorId);

  if (metadata.unit !== "euro(s)/habitant") {
    throw new Error(
      `Expected euro(s)/habitant for indicator ${definition.indicatorId}, received "${metadata.unit}".`,
    );
  }

  const sourceUrl = `${WALSTAT_API}/${definition.apiId}/${definition.level}+period=all`;
  const raw = await fetchJson(sourceUrl);
  const rows = walstatRowsSchema.parse(raw);
  const normalized = normalizeWalstatRows(
    rows,
    definition,
    metadata,
    sourceUrl,
  );

  if (normalized.unavailableRows.length > 0) {
    warnings.push({
      source: `IWEPS ${definition.indicatorId}`,
      code: "OBSERVATION_NOT_AVAILABLE",
      message:
        "WalStat marks these observations as non disponible; they were omitted, not converted to zero.",
      count: normalized.unavailableRows.length,
      examples: normalized.unavailableRows
        .slice(0, 5)
        .map(({ entity, year, niCode }) => `${entity} (${niCode}), ${year}`),
    });
  }

  return {
    observations: normalized.observations,
    source: {
      datasetId: definition.indicatorId,
      publisher: "IWEPS / WalStat",
      label: metadata.title,
      sourceUrl,
      retrievedAt,
      sourceUpdatedAt: metadata.modified,
      recordCount: normalized.observations.length,
    },
    unavailableRows: normalized.unavailableRows,
  };
}

function addMissingCellWarning(
  source: string,
  result: EurostatNormalizationResult,
): void {
  if (result.missingCellCount === 0) {
    return;
  }

  warnings.push({
    source,
    code: "MISSING_SOURCE_CELLS",
    message:
      "Cells absent from the source response were left absent and were not imputed as zero.",
    count: result.missingCellCount,
    examples: [],
  });
}

function assertUniqueObservations(
  observations: NormalizedObservation[],
): void {
  const keys = new Set<string>();

  for (const observation of observations) {
    const key = [
      observation.source,
      observation.sourceIndicatorId ?? observation.category,
      observation.entityId,
      observation.year,
      observation.flow,
      observation.category,
      observation.subcategory ?? "",
    ].join(":");

    if (keys.has(key)) {
      throw new Error(`Duplicate normalized observation: ${key}`);
    }

    keys.add(key);
  }
}

async function writeJsonAtomically(
  path: string,
  content: unknown,
  generatedAt: string,
): Promise<void> {
  const temporaryPath = `${path}.${generatedAt.replaceAll(":", "-")}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(content, null, 2)}\n`, "utf8");
  await rename(temporaryPath, path);
}

async function updateData(): Promise<void> {
  const generatedAt = new Date().toISOString();
  const outputDirectory = resolve(process.cwd(), "public", "data");
  const reportPath = resolve(outputDirectory, "data-update-report.json");
  await mkdir(outputDirectory, { recursive: true });

  const [catalog, eurostatResults, localizedCofogResults, inflation, federalBudget, revenue] = await Promise.all([
    capture("IWEPS catalogue", () => fetchText(WALSTAT_CATALOG)),
    Promise.all(
      eurostatRequests.map((request) =>
        capture(`Eurostat ${request.dataset}/${request.item}`, () =>
          fetchEurostat(request, generatedAt),
        ),
      ),
    ),
    Promise.all(
      (["EN", "DE"] as const).map((language) =>
        capture(`Eurostat COFOG labels ${language}`, () =>
          fetchEurostatCofogLabels(language),
        ),
      ),
    ),
    capture("Eurostat annual HICP", () => fetchInflation(generatedAt)),
    capture("BOSA federal budget", () => fetchFederalBudget(generatedAt)),
    capture("Eurostat revenue breakdown", () => fetchRevenue(generatedAt)),
  ]);

  const walstatResults =
    catalog === undefined
      ? []
      : await Promise.all(
          walstatSeries.map((definition) =>
            capture(`IWEPS ${definition.indicatorId}`, () =>
              fetchWalstat(definition, catalog, generatedAt),
            ),
          ),
        );

  const allResults = [...eurostatResults, ...walstatResults];
  const [englishCofogLabels, germanCofogLabels] = localizedCofogResults;

  if (
    errors.length > 0 ||
    allResults.some((result) => result === undefined) ||
    !englishCofogLabels ||
    !germanCofogLabels ||
    !inflation ||
    !federalBudget ||
    !revenue
  ) {
    const report = dataUpdateReportSchema.parse({
      generatedAt,
      status: "failed",
      outputs: [],
      warnings,
      errors:
        errors.length > 0
          ? errors
          : [{ source: "ETL", message: "A source response could not be loaded." }],
    });
    await writeJsonAtomically(reportPath, report, generatedAt);
    throw new Error(
      `${report.errors.length} source or validation error(s); see public/data/data-update-report.json.`,
    );
  }

  const eurostat = eurostatResults as EurostatResult[];
  const walstat = walstatResults as WalstatResult[];
  const nationalObservations = eurostat.flatMap(
    (result) => result.observations,
  );
  const walloniaObservations = walstat.flatMap(
    (result) => result.observations,
  );

  for (const [index, result] of eurostat.entries()) {
    const request = eurostatRequests[index];
    addMissingCellWarning(
      request ? `Eurostat ${request.dataset}/${request.item}` : "Eurostat",
      result,
    );
  }

  const cofogResult = await capture("Eurostat gov_10a_exp/COFOG", () =>
    fetchEurostatCofog(generatedAt),
  );

  if (cofogResult) {
    nationalObservations.push(...cofogResult.observations);
    eurostat.push(cofogResult);
    addMissingCellWarning("Eurostat gov_10a_exp/COFOG", cofogResult);
  }

  if (errors.length > 0 || !cofogResult) {
    const report = dataUpdateReportSchema.parse({
      generatedAt,
      status: "failed",
      outputs: [],
      warnings,
      errors:
        errors.length > 0
          ? errors
          : [{ source: "Eurostat COFOG", message: "The dataset was not loaded." }],
    });
    await writeJsonAtomically(reportPath, report, generatedAt);
    throw new Error(
      `${report.errors.length} source or validation error(s); see public/data/data-update-report.json.`,
    );
  }

  assertUniqueObservations(nationalObservations);
  assertUniqueObservations(walloniaObservations);

  const nationalDataset: NormalizedDataset = normalizedDatasetSchema.parse({
    schemaVersion: 1,
    generatedAt,
    sources: eurostat.map((result) => result.source),
    ...buildReferenceTables(
      nationalObservations,
      mergeCofogLabels(englishCofogLabels, germanCofogLabels),
    ),
    observations: nationalObservations,
  });
  const walloniaDataset: NormalizedDataset = normalizedDatasetSchema.parse({
    schemaVersion: 1,
    generatedAt,
    sources: walstat.map((result) => result.source),
    ...buildReferenceTables(walloniaObservations),
    observations: walloniaObservations,
  });
  const walloniaMapData = createWalloniaMapData(walloniaDataset);

  const nationalPath = resolve(outputDirectory, "national.json");
  const walloniaPath = resolve(outputDirectory, "wallonia-local.json");
  const walloniaMapPath = resolve(outputDirectory, "wallonia-map.json");
  const outputs = [
    { path: "public/data/national.json", records: nationalObservations.length },
    {
      path: "public/data/wallonia-local.json",
      records: walloniaObservations.length,
    },
    {
      path: "public/data/wallonia-map.json",
      records: walloniaMapData.observations.length,
    },
    { path: "public/data/inflation.json", records: inflation.indices.length },
    { path: "public/data/revenue.json", records: revenue.observations.length },
    { path: "public/data/federal-budget.json", records: federalBudget.budgets.reduce((count, budget) => count + budget.programs.length, 0) },
  ];

  await writeJsonAtomically(nationalPath, nationalDataset, generatedAt);
  await writeJsonAtomically(walloniaPath, walloniaDataset, generatedAt);
  await writeJsonAtomically(walloniaMapPath, walloniaMapData, generatedAt);
  await writeJsonAtomically(resolve(outputDirectory, "inflation.json"), inflation, generatedAt);
  await writeJsonAtomically(resolve(outputDirectory, "revenue.json"), revenue, generatedAt);
  await writeJsonAtomically(resolve(outputDirectory, "federal-budget.json"), federalBudget, generatedAt);

  const report = dataUpdateReportSchema.parse({
    generatedAt,
    status: "success",
    outputs,
    warnings,
    errors: [],
  });
  await writeJsonAtomically(reportPath, report, generatedAt);
  console.info(
    `Updated ${outputs.length} files: ${outputs.map(({ path, records }) => `${path} (${records})`).join(", ")}.`,
  );
}

updateData().catch(async (error: unknown) => {
  const message = errorMessage(error);

  if (errors.length === 0) {
    const generatedAt = new Date().toISOString();
    const report = dataUpdateReportSchema.parse({
      generatedAt,
      status: "failed",
      outputs: [],
      warnings,
      errors: [{ source: "ETL", message }],
    });

    try {
      const reportPath = resolve(
        process.cwd(),
        "public",
        "data",
        "data-update-report.json",
      );
      await mkdir(resolve(process.cwd(), "public", "data"), {
        recursive: true,
      });
      await writeJsonAtomically(reportPath, report, generatedAt);
    } catch (reportError) {
      console.error(
        `Could not write the failure report: ${errorMessage(reportError)}`,
      );
    }
  }

  console.error(message);
  process.exitCode = 1;
});
