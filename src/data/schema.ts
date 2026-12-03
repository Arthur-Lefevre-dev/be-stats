import { z } from "zod";

export const normalizedObservationSchema = z
  .object({
    entityId: z.string().min(1),
    entityName: z.string().min(1).optional(),
    entityType: z.enum([
      "country",
      "region",
      "community",
      "province",
      "municipality",
    ]),
    niCode: z.string().regex(/^\d{5}$/).optional(),
    year: z.number().int().min(1900).max(2100),
    flow: z.enum(["expense", "revenue", "balance", "debt"]),
    category: z.string().min(1),
    categoryLabel: z.string().min(1),
    subcategory: z.string().min(1).optional(),
    amountEUR: z.number().finite().optional(),
    perCapitaEUR: z.number().finite().optional(),
    unit: z.enum(["EUR", "EUR_PER_CAPITA"]),
    source: z.enum(["eurostat", "iweps"]),
    sourceIndicatorId: z.string().min(1).optional(),
    sourceUrl: z.url(),
    sourceUpdatedAt: z.string().min(1),
    accountingBasis: z.enum(["esa2010", "local-accounts"]),
    statusCode: z.string().min(1).optional(),
  })
  .superRefine((observation, context) => {
    const hasAmount = observation.amountEUR !== undefined;
    const hasPerCapita = observation.perCapitaEUR !== undefined;

    if (hasAmount === hasPerCapita) {
      context.addIssue({
        code: "custom",
        message: "Exactly one of amountEUR and perCapitaEUR must be present.",
      });
    }

    if (hasAmount && observation.unit !== "EUR") {
      context.addIssue({
        code: "custom",
        path: ["unit"],
        message: "Amount observations must use EUR.",
      });
    }

    if (hasPerCapita && observation.unit !== "EUR_PER_CAPITA") {
      context.addIssue({
        code: "custom",
        path: ["unit"],
        message: "Per-capita observations must use EUR_PER_CAPITA.",
      });
    }
  });

export const sourceMetadataSchema = z.object({
  datasetId: z.string().min(1),
  publisher: z.string().min(1),
  label: z.string().min(1),
  sourceUrl: z.url(),
  retrievedAt: z.iso.datetime(),
  sourceUpdatedAt: z.string().min(1),
  recordCount: z.number().int().nonnegative(),
});

export const entityReferenceSchema = z.object({
  entityId: z.string().min(1),
  entityName: z.string().min(1),
  entityType: z.enum([
    "country",
    "region",
    "community",
    "province",
    "municipality",
  ]),
  niCode: z.string().regex(/^\d{5}$/).optional(),
  parentEntityId: z.string().min(1).optional(),
  source: z.enum(["eurostat", "iweps"]),
  sourceUrl: z.url(),
});

export const categoryReferenceSchema = z.object({
  categoryId: z.string().min(1),
  flow: z.enum(["expense", "revenue", "balance", "debt"]),
  source: z.enum(["eurostat", "iweps"]),
  sourceCode: z.string().min(1),
  sourceIndicatorId: z.string().min(1).optional(),
  subcategory: z.string().min(1).optional(),
  labels: z.object({
    fr: z.string().min(1),
    nl: z.string().min(1).optional(),
    en: z.string().min(1).optional(),
    de: z.string().min(1).optional(),
  }),
});

export const normalizedDatasetSchema = z.object({
  schemaVersion: z.literal(1),
  generatedAt: z.iso.datetime(),
  sources: z.array(sourceMetadataSchema),
  entities: z.array(entityReferenceSchema),
  categories: z.array(categoryReferenceSchema),
  observations: z.array(normalizedObservationSchema),
});

export const dataUpdateReportSchema = z.object({
  generatedAt: z.iso.datetime(),
  status: z.enum(["success", "failed"]),
  outputs: z.array(
    z.object({
      path: z.string().min(1),
      records: z.number().int().nonnegative(),
    }),
  ),
  warnings: z.array(
    z.object({
      source: z.string().min(1),
      code: z.string().min(1),
      message: z.string().min(1),
      count: z.number().int().nonnegative(),
      examples: z.array(z.string()),
    }),
  ),
  errors: z.array(
    z.object({
      source: z.string().min(1),
      message: z.string().min(1),
    }),
  ),
});

export type NormalizedObservation = z.infer<
  typeof normalizedObservationSchema
>;
export type SourceMetadata = z.infer<typeof sourceMetadataSchema>;
export type EntityReference = z.infer<typeof entityReferenceSchema>;
export type CategoryReference = z.infer<typeof categoryReferenceSchema>;
export type NormalizedDataset = z.infer<typeof normalizedDatasetSchema>;
export type DataUpdateReport = z.infer<typeof dataUpdateReportSchema>;
