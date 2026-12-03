import ExcelJS from "exceljs";
import { federalBudgetSchema, normalizeFederalBudgetRows } from "../src/data/federal-budget";

const sources = [
  {
    year: 2021, version: "initial",
    url: "https://bosa.d8.pr.belgium.be/sites/default/files/documents/2021_expense_initiele_begroting_-_budget_initial-amende.xlsx",
    format: "legacy",
  },
  {
    year: 2021, version: "adjusted",
    url: "https://bosa.belgium.be/sites/default/files/content/documents/2021%20CB%20D%C3%A9penses.xlsx",
    format: "online", cycle: 1, phase: 10,
  },
  {
    year: 2022, version: "initial",
    url: "https://bosa.d8.pr.belgium.be/sites/default/files/documents/01_2022_copy_of_ebudget-expenses_cycle_ini_2022%20%281%29.xlsx",
    format: "legacy",
  },
  {
    year: 2022, version: "adjusted",
    url: "https://bosa.belgium.be/sites/default/files/content/documents/2022%20CB%20D%C3%A9penses.xlsx",
    format: "online", cycle: 1, phase: 9,
  },
  {
    year: 2023, version: "initial",
    url: "https://bosa.belgium.be/sites/default/files/content/documents/D%C3%A9penses%20Ini%202023.xlsx",
    format: "online", cycle: 0, phase: 9,
  },
  {
    year: 2023, version: "adjusted",
    url: "https://bosa.belgium.be/sites/default/files/content/documents/2023%20CB%20D%C3%A9penses.xlsx",
    format: "online", cycle: 1, phase: 10,
  },
  {
    year: 2024,
    version: "initial",
    url: "https://bosa.belgium.be/sites/default/files/content/documents/Expenses_Cycle_INI_2024.xlsx",
    format: "online",
    cycle: 0,
    phase: 9,
  },
  {
    year: 2024,
    version: "adjusted",
    url: "https://bosa.belgium.be/sites/default/files/content/documents/2024%20CB%20D%C3%A9penses.xlsx",
    format: "online",
    cycle: 1,
    phase: 1,
  },
  {
    year: 2025, version: "initial",
    url: "https://bosa.belgium.be/sites/default/files/content/documents/2025%20Initial%20D%C3%A9penses.xlsx",
    format: "online", cycle: 0, phase: 9,
  },
] as const;

async function fetchBudget(source: typeof sources[number]) {
  const response = await fetch(source.url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`BOSA ${source.version}: HTTP ${response.status}`);
  const lastModified = response.headers.get("last-modified");
  const updated = lastModified ? new Date(lastModified) : null;
  if (updated && Number.isNaN(updated.getTime())) {
    throw new Error(`BOSA ${source.version}: invalid Last-Modified header`);
  }
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await response.arrayBuffer());
  const legacy = source.format === "legacy";
  const sheet = workbook.getWorksheet(legacy ? `expense ${source.year}` : "BudgetOnline");
  if (!sheet) throw new Error(`BOSA ${source.year} ${source.version}: missing expected sheet`);
  if (source.format === "online") {
    const criteria = sheet.getCell("A3").value;
    const expected = `Criterias are : BudgetYear [${source.year}], BudgetCycle [${source.cycle}], BudgetType [0 - Expenses], PhaseNumber [${source.phase}], SPF [%]`;
    if (criteria !== expected) throw new Error(`BOSA ${source.year} ${source.version}: unexpected workbook criteria: ${criteria}`);
  } else if (sheet.getCell("A2").value !== `Budget Online - Online Begroting ${source.year}`) {
    throw new Error(`BOSA ${source.year} ${source.version}: unexpected workbook title`);
  }
  const expectedHeaders: Record<number, string> = legacy ? {
    1: "Year", 2: "DEP", 3: "SPF/FOD FR", 4: "SPF/FOD NL", 5: "OA/DO",
    6: "DO FR", 7: "DO NL", 8: "PROG", 9: "PROG FR", 10: "PROG NL",
    11: "ACT", 12: "ESR1/ SEC1", 13: "ESR2 / SEC2", 14: "ON /NO", 15: "DC",
    22: `${source.year} CE/VK`, 23: `${source.year} CL/VeK`,
  } : {
    1: "Year", 3: "SPF", 4: "SPF/FOD FR", 5: "SPF/FOD NL", 6: "DO",
    7: "DO FR", 8: "DO NL", 9: "PROG", 10: "PROG FR", 11: "PROG NL",
    12: "ACT", 13: "SEC1", 14: "SEC2", 15: "NO", 16: "LIT", 17: "DC",
    24: `${source.year} CE/VK`, 25: `${source.year} CL/VeK`,
  };
  for (const [column, header] of Object.entries(expectedHeaders)) {
    if (sheet.getRow(legacy ? 4 : 6).getCell(Number(column)).value !== header) {
      throw new Error(`BOSA ${source.year} ${source.version}: unexpected column ${column}`);
    }
  }
  const rows: unknown[] = [];
  for (let index = legacy ? 5 : 7; index <= sheet.rowCount; index++) {
    const row = sheet.getRow(index);
    rows.push(legacy ? {
      year: row.getCell(1).value, section: row.getCell(2).value,
      sectionFr: row.getCell(3).value, sectionNl: row.getCell(4).value,
      division: row.getCell(5).value, divisionFr: row.getCell(6).value,
      divisionNl: row.getCell(7).value, program: row.getCell(8).value,
      programFr: row.getCell(9).value, programNl: row.getCell(10).value,
      activity: row.getCell(11).value, sec1: row.getCell(12).value,
      sec2: row.getCell(13).value, number: row.getCell(14).value,
      letter: null, creditType: row.getCell(15).value,
      commitment: row.getCell(22).value, liquidation: row.getCell(23).value,
    } : {
      year: row.getCell(1).value, section: row.getCell(3).value,
      sectionFr: row.getCell(4).value, sectionNl: row.getCell(5).value,
      division: row.getCell(6).value, divisionFr: row.getCell(7).value,
      divisionNl: row.getCell(8).value, program: row.getCell(9).value,
      programFr: row.getCell(10).value, programNl: row.getCell(11).value,
      activity: row.getCell(12).value, sec1: row.getCell(13).value,
      sec2: row.getCell(14).value, number: row.getCell(15).value,
      letter: row.getCell(16).value, creditType: row.getCell(17).value,
      commitment: row.getCell(24).value, liquidation: row.getCell(25).value,
    });
  }
  return { year: source.year, version: source.version, sourceUrl: source.url,
    sourceUpdatedAt: updated?.toISOString() ?? null, programs: normalizeFederalBudgetRows(rows, source.year) };
}

export async function fetchFederalBudget(generatedAt: string) {
  return federalBudgetSchema.parse({
    generatedAt,
    budgets: await Promise.all(sources.map(fetchBudget)),
  });
}
