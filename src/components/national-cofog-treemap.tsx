"use client";

import { ChevronLeft } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { NationalDashboardSource } from "@/data/national-dashboard";
import { SourceAttribution } from "./source-attribution";

const classificationSourceUrl = "https://unstats.un.org/unsd/publication/SeriesM/SeriesM_84E.pdf";

export type FunctionDatum = {
  code: string;
  label: string;
  amountEUR: number;
  statusCode?: string;
  comparisonAmountEUR?: number;
  hasChildren: boolean;
};

type NationalCofogTreemapProps = {
  data: FunctionDatum[];
  selectedCategory: string;
  selectedCategoryLabel: string;
  selectedYear: number;
  comparisonYear?: number;
  source: NationalDashboardSource;
  retrievedAt: string;
  onSelectCategory: (category: string) => void;
};

function formatCurrency(value: number, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

export function NationalCofogTreemap({
  data,
  selectedCategory,
  selectedCategoryLabel,
  selectedYear,
  comparisonYear,
  source,
  retrievedAt,
  onSelectCategory,
}: NationalCofogTreemapProps) {
  const locale = useLocale();
  const format = useFormatter();
  const t = useTranslations("overview");
  const descriptions = useTranslations("cofogDescriptions");
  const isDutch = locale === "nl";
  const sorted = [...data].sort((a, b) => b.amountEUR - a.amountEUR);
  const maximum = Math.max(0, ...sorted.map((item) => item.amountEUR));

  return (
    <section className="chart-panel" aria-labelledby="cofog-title">
      <div className="chart-heading cofog-heading">
        <div>
          <p className="eyebrow">{selectedYear}</p>
          <h2 id="cofog-title">{t("distributionTitle")}</h2>
          <p className="muted-copy">{selectedCategory === "TOTAL" ? t("distributionDescription") : t("cofogDetailsHint")}</p>
        </div>
        {selectedCategory !== "TOTAL" ? (
          <Button
            type="button"
            variant="outline"
            className="back-button"
            onClick={() => onSelectCategory("TOTAL")}
          >
            <ChevronLeft aria-hidden="true" />
            {t("backToFunctions")}
          </Button>
        ) : null}
      </div>

      <p className="treemap-breadcrumb" aria-live="polite">
        {t("allFunctions")}
        {selectedCategory !== "TOTAL" ? (
          <><span aria-hidden="true">/</span> {selectedCategoryLabel}</>
        ) : null}
      </p>

      {selectedCategory !== "TOTAL" ? (
        <div className="cofog-explanation">
          <strong>{selectedCategoryLabel}</strong>
          <p>{descriptions.has(selectedCategory) ? descriptions(selectedCategory) : t("cofogExplanationUnavailable")}</p>
          <a href={classificationSourceUrl} target="_blank" rel="noreferrer">
            {t("cofogExplanationSource")} ↗
          </a>
        </div>
      ) : null}

      {data.length > 0 ? (
        <ol className="cofog-bars">
          {sorted.map((item) => (
            <li key={item.code}>
              {item.hasChildren ? (
                <button className="cofog-row" type="button" onClick={() => onSelectCategory(item.code)}>
                  <span className="cofog-row-heading">
                    <span>{item.label} <span aria-hidden="true">›</span></span>
                    <strong>{formatCurrency(item.amountEUR, locale)}</strong>
                  </span>
                  <span className="cofog-track" aria-hidden="true">
                    <span style={{ width: `${maximum > 0 ? item.amountEUR / maximum * 100 : 0}%` }} />
                  </span>
                </button>
              ) : (
                <details className="cofog-detail">
                  <summary className="cofog-row">
                    <span className="cofog-row-heading">
                      <span>{item.label} <span className="cofog-info-icon" aria-hidden="true">ⓘ</span></span>
                      <strong>{formatCurrency(item.amountEUR, locale)}</strong>
                    </span>
                    <span className="cofog-track" aria-hidden="true">
                      <span style={{ width: `${maximum > 0 ? item.amountEUR / maximum * 100 : 0}%` }} />
                    </span>
                  </summary>
                  <div className="cofog-explanation">
                    <p>{descriptions.has(item.code) ? descriptions(item.code) : t("cofogExplanationUnavailable")}</p>
                    <a href={classificationSourceUrl} target="_blank" rel="noreferrer">
                      {t("cofogExplanationSource")} ↗
                    </a>
                  </div>
                </details>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="notice" role="status">
          {t("noSubcategories")}
        </p>
      )}

      <p className="method-note">{t("cofogDefinition")}</p>
      <p className="muted-copy">{t("cofogExamplesNote")}</p>
      {isDutch ? (
        <p className="method-note">{t("cofogDutchLabels")}</p>
      ) : null}
      <SourceAttribution source={source} retrievedAt={retrievedAt} />

      <details className="chart-data-table">
        <summary>{t("chartTable")}</summary>
        <div className="data-table-scroll">
          <table>
            <caption>
              {`${selectedCategoryLabel} — ${selectedYear}${
                comparisonYear !== undefined ? ` / ${comparisonYear}` : ""
              }`}
            </caption>
            <thead>
              <tr>
                <th scope="col">{t("category")}</th>
                <th scope="col">{t("amount")}</th>
                {comparisonYear !== undefined ? (
                  <th scope="col">{comparisonYear}</th>
                ) : null}
                <th scope="col">{t("provisional")}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((item) => (
                <tr key={item.code}>
                  <th scope="row">{item.label}</th>
                  <td>
                    {format.number(item.amountEUR, {
                      style: "currency",
                      currency: "EUR",
                      maximumFractionDigits: 0,
                    })}
                  </td>
                  {comparisonYear !== undefined ? (
                    <td>
                      {item.comparisonAmountEUR === undefined
                        ? t("dataUnavailable")
                        : format.number(item.comparisonAmountEUR, {
                            style: "currency",
                            currency: "EUR",
                            maximumFractionDigits: 0,
                          })}
                    </td>
                  ) : null}
                  <td>
                    {item.statusCode === "p" ? t("provisional") : "—"}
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
