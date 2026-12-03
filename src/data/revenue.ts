import { z } from "zod";
import { sourceMetadataSchema } from "./schema";

// These are published ESA transactions, not a classification by spending function.
export const revenueChildren: Record<string, readonly string[]> = {
  TR: ["P11_P12_P131", "D2REC", "D39REC", "D4REC", "D5REC", "D61REC", "D7REC", "D9REC"],
  P11_P12_P131: ["P11", "P12", "P131"],
  D2REC: ["D21REC", "D29REC"],
  D21REC: ["D211REC"],
  D4REC: ["D41REC", "D42_TO_D45REC"],
  D42_TO_D45REC: ["D42REC", "D43REC", "D44REC", "D45REC"],
  D5REC: ["D51REC", "D59REC"],
  D51REC: ["D51A_C1REC", "D51B_C2REC"],
  D61REC: ["D611REC", "D613REC"],
  D7REC: ["D71REC", "D72REC", "D73REC", "D74REC", "D75REC", "D76REC"],
  D9REC: ["D91REC", "D92_D99REC"],
  D92_D99REC: ["D92REC", "D99REC"],
};

export const revenueCodes = [...new Set(Object.values(revenueChildren).flat())];

export const revenueDataSchema = z.object({
  generatedAt: z.iso.datetime(),
  source: sourceMetadataSchema,
  labels: z.record(z.string(), z.object({ fr: z.string(), en: z.string(), de: z.string() })),
  observations: z.array(z.object({
    category: z.string(),
    year: z.number().int(),
    amountEUR: z.number().finite(),
    statusCode: z.string().optional(),
  })),
});

export type RevenueData = z.infer<typeof revenueDataSchema>;
