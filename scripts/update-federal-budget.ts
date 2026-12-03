import { rename, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fetchFederalBudget } from "./federal-budget-source";

async function main() {
  const data = await fetchFederalBudget(new Date().toISOString());
  const path = resolve("public", "data", "federal-budget.json");
  const temp = `${path}.tmp`;
  await writeFile(temp, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  await rename(temp, path);
  console.info(`Updated federal budget: ${data.budgets.length} versions.`);
}

main().catch((error: unknown) => {
  console.error("Federal budget update failed:", error);
  process.exitCode = 1;
});
