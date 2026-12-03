import { z } from "zod";
import { jsonStatDatasetSchema } from "./normalizers";

export const inflationDataSchema = z.object({
  generatedAt: z.iso.datetime(),
  source: z.object({
    datasetId: z.literal("prc_hicp_aind"),
    publisher: z.literal("Eurostat"),
    label: z.string().min(1),
    sourceUrl: z.url(),
    sourceUpdatedAt: z.string().min(1),
  }),
  indices: z.array(z.object({
    year: z.number().int().min(1900).max(2100),
    index: z.number().positive().finite(),
    statusCode: z.string().optional(),
  })).min(1),
}).superRefine((data, context) => {
  const years = data.indices.map((item) => item.year);
  if (new Set(years).size !== years.length) {
    context.addIssue({ code: "custom", message: "Duplicate inflation years." });
  }
});

export type InflationData = z.infer<typeof inflationDataSchema>;

export function normalizeInflation(raw: unknown, sourceUrl: string, generatedAt: string): InflationData {
  const dataset = jsonStatDatasetSchema.parse(raw);
  if (dataset.extension.id !== "PRC_HICP_AIND") {
    throw new Error(`Unexpected inflation dataset ${dataset.extension.id}.`);
  }
  const dimensions = ["freq", "unit", "coicop", "geo", "time"];
  if (dataset.id.join(",") !== dimensions.join(",") || dataset.size.length !== dimensions.length) {
    throw new Error("Unexpected Eurostat inflation dimensions.");
  }
  for (const [position, code] of ["A", "INX_A_AVG", "CP00", "BE"].entries()) {
    const dimension = dataset.dimension[dimensions[position] ?? ""];
    if (dataset.size[position] !== 1 || dimension?.category.index[code] !== 0 ||
      Object.keys(dimension.category.index).length !== 1) {
      throw new Error(`Unexpected Eurostat inflation slice for ${dimensions[position]}.`);
    }
  }
  const times = dataset.dimension.time?.category.index;
  if (!times || dataset.size[4] !== Object.keys(times).length) {
    throw new Error("Invalid Eurostat inflation time dimension.");
  }
  const yearsByIndex = new Map<number, number>();
  for (const [year, position] of Object.entries(times)) {
    if (!/^\d{4}$/.test(year) || position >= (dataset.size[4] ?? 0) || yearsByIndex.has(position)) {
      throw new Error(`Invalid Eurostat inflation year ${year}.`);
    }
    yearsByIndex.set(position, Number(year));
  }
  const indices = Object.entries(dataset.value).flatMap(([key, value]) => {
    if (!/^(0|[1-9]\d*)$/.test(key) || !yearsByIndex.has(Number(key))) {
      throw new Error(`Invalid Eurostat inflation cell ${key}.`);
    }
    if (value === null) return [];
    return [{ year: yearsByIndex.get(Number(key)), index: value, statusCode: dataset.status?.[key] }];
  });
  return inflationDataSchema.parse({
    generatedAt,
    source: {
      datasetId: "prc_hicp_aind",
      publisher: "Eurostat",
      label: dataset.label,
      sourceUrl,
      sourceUpdatedAt: dataset.updated,
    },
    indices: indices.sort((a, b) => (a.year ?? 0) - (b.year ?? 0)),
  });
}

export function inflationEquivalent(data: InflationData, amount: number, year: number) {
  const reference = data.indices
    .filter((item) => item.year < Number(data.generatedAt.slice(0, 4)))
    .reduce<(typeof data.indices)[number] | undefined>(
      (latest, item) => !latest || item.year > latest.year ? item : latest,
      undefined,
    );
  const original = data.indices.find((item) => item.year === year);
  if (!reference || !original) return undefined;
  return {
    referenceYear: reference.year,
    sourceIndex: original.index,
    referenceIndex: reference.index,
    provisional: original.statusCode === "p" || reference.statusCode === "p",
    amount: amount * reference.index / original.index,
  };
}
