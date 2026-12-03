import { z } from "zod";

const budgetProgramSchema = z.object({
  code: z.string().regex(/^\d{2}\.\d{2}\.\d$/),
  sectionFr: z.string().min(1),
  sectionNl: z.string().min(1),
  divisionFr: z.string(),
  divisionNl: z.string(),
  programFr: z.string().nullable(),
  programNl: z.string().nullable(),
  commitmentEUR: z.number().int().safe(),
  liquidationEUR: z.number().int().safe(),
});

export const federalBudgetSchema = z.object({
  generatedAt: z.iso.datetime(),
  budgets: z.array(z.object({
    year: z.number().int().min(1900).max(2100),
    version: z.enum(["initial", "adjusted"]),
    sourceUrl: z.url(),
    sourceUpdatedAt: z.iso.datetime().nullable(),
    programs: z.array(budgetProgramSchema).min(1),
  })).min(1),
}).superRefine((data, ctx) => {
  if (new Set(data.budgets.map((budget) => `${budget.year}:${budget.version}`)).size !== data.budgets.length) {
    ctx.addIssue({ code: "custom", message: "Duplicate federal budget year and version." });
  }
});

const rowSchema = z.object({
  year: z.string().regex(/^\d{4}$/),
  section: z.string().regex(/^\d{2}$/),
  sectionFr: z.string().min(1),
  sectionNl: z.string().min(1),
  division: z.string().regex(/^\d{2}$/),
  divisionFr: z.string(),
  divisionNl: z.string(),
  program: z.string().regex(/^\d$/),
  programFr: z.string().nullable(),
  programNl: z.string().nullable(),
  activity: z.string().min(1),
  sec1: z.string().min(1),
  sec2: z.string().min(1),
  number: z.string().min(1),
  letter: z.string().min(1).nullable(),
  creditType: z.enum(["30", "50"]),
  commitment: z.number().int().safe(),
  liquidation: z.number().int().safe(),
});

export function normalizeFederalBudgetRows(rows: unknown[], year: number) {
  const parsed = z.array(rowSchema).min(1).parse(rows);
  const identities = new Set<string>();
  const programs = new Map<string, z.infer<typeof budgetProgramSchema>>();
  for (const row of parsed) {
    if (row.year !== String(year)) throw new Error(`Unexpected budget year ${row.year}; expected ${year}`);
    const code = `${row.section}.${row.division}.${row.program}`;
    const identity = [code, row.activity, row.sec1, row.sec2, row.number, row.letter, row.creditType].join(":");
    if (identities.has(identity)) throw new Error(`Duplicate budget allocation ${identity}`);
    identities.add(identity);
    const labels = {
      sectionFr: row.sectionFr, sectionNl: row.sectionNl,
      divisionFr: row.divisionFr, divisionNl: row.divisionNl,
      programFr: row.programFr, programNl: row.programNl,
    };
    const program = programs.get(code);
    if (program) {
      for (const key of Object.keys(labels) as Array<keyof typeof labels>) {
        if (program[key] !== labels[key]) throw new Error(`Conflicting budget labels for ${code}`);
      }
      program.commitmentEUR += row.commitment * 1000;
      program.liquidationEUR += row.liquidation * 1000;
    } else {
      programs.set(code, {
        code, ...labels,
        commitmentEUR: row.commitment * 1000,
        liquidationEUR: row.liquidation * 1000,
      });
    }
  }
  return z.array(budgetProgramSchema).parse([...programs.values()]);
}
