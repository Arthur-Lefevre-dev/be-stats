import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fetchInflation } from "./inflation-source";

try {
  const data = await fetchInflation(new Date().toISOString());
  await writeFile(resolve(process.cwd(), "public", "data", "inflation.json"), `${JSON.stringify(data, null, 2)}\n`);
  console.info(`Updated inflation indices: ${data.indices.length} years.`);
} catch (error) {
  console.error("Could not update inflation indices:", error);
  process.exitCode = 1;
}
