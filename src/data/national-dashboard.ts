import nationalJson from "../../public/data/national.json";
import {
  normalizedDatasetSchema,
  type CategoryReference,
  type NormalizedDataset,
  type NormalizedObservation,
  type SourceMetadata,
} from "./schema";

export type NationalDashboardPoint = {
  year: number;
  flow: NormalizedObservation["flow"];
  category: string;
  amountEUR: number;
  statusCode?: string;
};

export type NationalDashboardSource = Pick<
  SourceMetadata,
  "datasetId" | "publisher" | "label" | "sourceUrl" | "sourceUpdatedAt"
>;

export type NationalDashboardCategory = Pick<
  CategoryReference,
  "sourceCode" | "labels"
>;

export type NationalDashboardData = {
  generatedAt: string;
  years: number[];
  cofogYears: number[];
  points: NationalDashboardPoint[];
  categories: NationalDashboardCategory[];
  sources: Record<string, NationalDashboardSource>;
};

const mainCategories = new Set(["TR", "TE", "B9", "GD"]);

export function createNationalDashboardData(
  dataset: NormalizedDataset,
): NationalDashboardData {
  const observations = dataset.observations.filter(
    (observation) =>
      observation.entityId === "BE" &&
      observation.source === "eurostat" &&
      ((observation.sourceIndicatorId === "GOV_10A_MAIN" &&
        mainCategories.has(observation.category)) ||
        (observation.sourceIndicatorId === "GOV_10DD_EDPT1" &&
          observation.category === "GD") ||
        (observation.sourceIndicatorId === "GOV_10A_EXP" &&
          (observation.category === "TOTAL" ||
            observation.category.startsWith("GF")))),
  );

  const points = observations.map((observation) => {
    if (observation.amountEUR === undefined) {
      throw new Error(
        `National observation ${observation.category}/${observation.year} is missing its EUR amount.`,
      );
    }

    return {
      year: observation.year,
      flow: observation.flow,
      category: observation.category,
      amountEUR: observation.amountEUR,
      statusCode: observation.statusCode,
    };
  });

  const mainYears = new Set(
    points
      .filter(
        (point) =>
          point.category === "TR" ||
          point.category === "TE" ||
          point.category === "B9" ||
          point.category === "GD",
      )
      .map((point) => point.year),
  );
  const cofogYears = new Set(
    observations
      .filter(
        (observation) =>
          observation.sourceIndicatorId === "GOV_10A_EXP" &&
          observation.category === "TOTAL",
      )
      .map((observation) => observation.year),
  );
  const categories = dataset.categories
    .filter(
      (category) =>
        category.source === "eurostat" &&
        category.sourceIndicatorId === "GOV_10A_EXP",
    )
    .map(({ sourceCode, labels }) => ({ sourceCode, labels }))
    .sort((left, right) => left.sourceCode.localeCompare(right.sourceCode));

  const sources: NationalDashboardData["sources"] = {};
  for (const source of dataset.sources) {
    sources[source.datasetId] = {
      datasetId: source.datasetId,
      publisher: source.publisher,
      label: source.label,
      sourceUrl: source.sourceUrl,
      sourceUpdatedAt: source.sourceUpdatedAt,
    };
  }

  return {
    generatedAt: dataset.generatedAt,
    years: [...mainYears].sort((a, b) => a - b),
    cofogYears: [...cofogYears].sort((a, b) => a - b),
    points,
    categories,
    sources,
  };
}

export const nationalDashboardData = createNationalDashboardData(
  normalizedDatasetSchema.parse(nationalJson),
);
