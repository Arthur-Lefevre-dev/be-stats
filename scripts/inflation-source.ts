import { normalizeInflation } from "../src/data/inflation";

export const inflationUrl =
  "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_aind?geo=BE&freq=A&unit=INX_A_AVG&coicop=CP00&sinceTimePeriod=1995&lang=FR";

export async function fetchInflation(generatedAt: string) {
  const response = await fetch(inflationUrl, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error(`Eurostat inflation HTTP ${response.status}`);
  return normalizeInflation(await response.json(), inflationUrl, generatedAt);
}
