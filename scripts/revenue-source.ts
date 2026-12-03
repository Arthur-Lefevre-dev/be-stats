import { jsonStatDatasetSchema, normalizeEurostatMain } from "../src/data/normalizers";
import { revenueCodes, revenueDataSchema, type RevenueData } from "../src/data/revenue";

export async function fetchRevenue(generatedAt: string): Promise<RevenueData> {
  const url = new URL("https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/gov_10a_main");
  url.search = new URLSearchParams({
    geo: "BE", freq: "A", unit: "MIO_EUR", sector: "S13",
    sinceTimePeriod: "1995", lang: "FR",
  }).toString();
  for (const code of revenueCodes) url.searchParams.append("na_item", code);
  const sourceUrl = url.toString();
  async function load(language: "FR" | "EN" | "DE") {
    const localizedUrl = new URL(sourceUrl);
    localizedUrl.searchParams.set("lang", language);
    const response = await fetch(localizedUrl, { signal: AbortSignal.timeout(60_000) });
    if (!response.ok) throw new Error(`Eurostat revenue: HTTP ${response.status} for ${localizedUrl}`);
    const dataset = jsonStatDatasetSchema.parse(await response.json());
    if (dataset.extension.id !== "GOV_10A_MAIN") {
      throw new Error(`Expected GOV_10A_MAIN, received ${dataset.extension.id}.`);
    }
    for (const code of revenueCodes) {
      if (dataset.dimension.na_item?.category.index[code] === undefined || !dataset.dimension.na_item.category.label[code]) {
        throw new Error(`Eurostat revenue response is missing requested category ${code} (${language}).`);
      }
    }
    return dataset;
  }
  const [dataset, english, german] = await Promise.all([load("FR"), load("EN"), load("DE")]);
  const normalized = normalizeEurostatMain(dataset, sourceUrl, revenueCodes, "revenue");
  if (!normalized.observations.length) throw new Error("Eurostat revenue response contains no observations.");
  return revenueDataSchema.parse({
    generatedAt,
    source: {
      datasetId: "gov_10a_main:revenue-breakdown",
      publisher: "Eurostat",
      label: dataset.label,
      sourceUrl,
      retrievedAt: generatedAt,
      sourceUpdatedAt: dataset.updated,
      recordCount: normalized.observations.length,
    },
    labels: Object.fromEntries(revenueCodes.map((code) => [code, {
      fr: dataset.dimension.na_item.category.label[code],
      en: english.dimension.na_item.category.label[code],
      de: german.dimension.na_item.category.label[code],
    }])),
    observations: normalized.observations.map(({ category, year, amountEUR, statusCode }) => ({
      category, year, amountEUR, statusCode,
    })),
  });
}
