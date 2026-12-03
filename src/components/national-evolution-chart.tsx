"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { NationalDashboardSource } from "@/data/national-dashboard";
import { SourceAttribution } from "./source-attribution";

export type EvolutionDatum = {
  year: number;
  amountEUR: number | null;
  statusCode?: string;
};

type NationalEvolutionChartProps = {
  data: EvolutionDatum[];
  flowLabel: string;
  selectedYear: number;
  selectedAmountEUR?: number;
  comparisonYear?: number;
  comparisonAmountEUR?: number;
  source: NationalDashboardSource;
  retrievedAt: string;
};

function formatBillions(value: number, locale: string) {
  const formatted = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(value / 1_000_000_000);
  return `${formatted} ${locale === "en" ? "bn" : locale === "de" ? "Mrd." : locale === "nl" ? "mld." : "Md"} €`;
}

export function NationalEvolutionChart({
  data,
  flowLabel,
  selectedYear,
  selectedAmountEUR,
  comparisonYear,
  comparisonAmountEUR,
  source,
  retrievedAt,
}: NationalEvolutionChartProps) {
  const locale = useLocale();
  const format = useFormatter();
  const t = useTranslations("overview");

  return (
    <section className="chart-panel" aria-labelledby="evolution-title">
      <div className="chart-heading">
        <div>
          <p className="eyebrow">{flowLabel}</p>
          <h2 id="evolution-title">{t("evolutionTitle")}</h2>
          <p className="muted-copy">{t("evolutionDescription")}</p>
        </div>
      </div>

      <div className="chart-canvas" aria-label={`${flowLabel}, ${t("evolutionTitle")}`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 20, right: 12, bottom: 4, left: 8 }}>
            <CartesianGrid
              stroke="var(--line)"
              strokeDasharray="4 5"
              vertical={false}
            />
            <XAxis
              dataKey="year"
              type="number"
              domain={["dataMin", "dataMax"]}
              tick={{ fill: "var(--muted-text)", fontSize: 12 }}
              tickLine={false}
              axisLine={{ stroke: "var(--line)" }}
              tickFormatter={(value: number) => String(value)}
              minTickGap={28}
            />
            <YAxis
              width={65}
              tick={{ fill: "var(--muted-text)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value: number) => formatBillions(value, locale)}
            />
            <Tooltip
              labelFormatter={(value) => `${t("year")} ${value}`}
              formatter={(value) =>
                typeof value === "number"
                  ? format.number(value, {
                      maximumFractionDigits: 0,
                      style: "currency",
                      currency: "EUR",
                      notation: "compact",
                    })
                  : t("dataUnavailable")
              }
              contentStyle={{
                border: "1px solid var(--line)",
                borderRadius: "12px",
                background: "var(--panel)",
                color: "var(--foreground)",
              }}
            />
            <Line
              type="monotone"
              dataKey="amountEUR"
              name={flowLabel}
              stroke="var(--brand)"
              strokeWidth={3}
              dot={false}
              activeDot={{ r: 5, fill: "var(--brand)" }}
              connectNulls={false}
              isAnimationActive={false}
            />
            {selectedAmountEUR !== undefined ? (
              <ReferenceDot
                x={selectedYear}
                y={selectedAmountEUR}
                r={5}
                fill="var(--brand)"
                stroke="var(--panel)"
                strokeWidth={2}
              />
            ) : null}
            {comparisonYear !== undefined &&
            comparisonAmountEUR !== undefined ? (
              <ReferenceDot
                x={comparisonYear}
                y={comparisonAmountEUR}
                r={5}
                fill="#d8794a"
                stroke="var(--panel)"
                strokeWidth={2}
              />
            ) : null}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <ul className="chart-legend" aria-label={t("chartLegend")}>
        <li>
          <span className="chart-legend-dot chart-legend-selected" aria-hidden="true" />
          {t("selectedYearMarker", { year: selectedYear })}
        </li>
        {comparisonYear !== undefined && comparisonAmountEUR !== undefined ? (
          <li>
            <span className="chart-legend-dot chart-legend-comparison" aria-hidden="true" />
            {t("comparisonYearMarker", { year: comparisonYear })}
          </li>
        ) : null}
      </ul>

      <SourceAttribution source={source} retrievedAt={retrievedAt} />

      <details className="chart-data-table">
        <summary>{t("chartTable")}</summary>
        <div className="data-table-scroll">
          <table>
            <caption>{`${flowLabel} — ${t("currentEuros")}`}</caption>
            <thead>
              <tr>
                <th scope="col">{t("year")}</th>
                <th scope="col">{t("amount")}</th>
                <th scope="col">{t("provisional")}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((point) => (
                <tr key={point.year}>
                  <th scope="row">{point.year}</th>
                  <td>
                    {point.amountEUR === null
                      ? t("dataUnavailable")
                      : format.number(point.amountEUR, {
                          style: "currency",
                          currency: "EUR",
                          maximumFractionDigits: 0,
                        })}
                  </td>
                  <td>
                    {point.statusCode === "p" ? t("provisional") : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
