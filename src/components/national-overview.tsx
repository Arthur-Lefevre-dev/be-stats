"use client";

import { Pause, Play } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import type {
  NationalDashboardData,
} from "@/data/national-dashboard";
import { NationalCofogTreemap } from "./national-cofog-treemap";
import type { FunctionDatum } from "./national-cofog-treemap";
import {
  NationalEvolutionChart,
  type EvolutionDatum,
} from "./national-evolution-chart";
import { SourceAttribution } from "./source-attribution";
import inflationJson from "../../public/data/inflation.json";
import { inflationDataSchema, inflationEquivalent } from "@/data/inflation";
import { FederalGovernments } from "./federal-governments";
import { FederalBudget } from "./federal-budget";
import { NationalRevenueBreakdown } from "./national-revenue-breakdown";

const inflation = inflationDataSchema.parse(inflationJson);

type MainFlow = "expense" | "revenue" | "balance" | "debt";

const flowCategories: Record<MainFlow, string> = {
  expense: "TE",
  revenue: "TR",
  balance: "B9",
  debt: "GD",
};

const sourceIds: Record<MainFlow, string> = {
  expense: "gov_10a_main:TE",
  revenue: "gov_10a_main:TR",
  balance: "gov_10a_main:B9",
  debt: "gov_10dd_edpt1:GD",
};

const flowTitleKeys: Record<MainFlow, "kpiExpense" | "kpiRevenue" | "kpiBalance" | "kpiDebt"> = {
  expense: "kpiExpense",
  revenue: "kpiRevenue",
  balance: "kpiBalance",
  debt: "kpiDebt",
};

function updateSearchParam(key: string, value: string) {
  const params = new URLSearchParams(window.location.search);
  if (value) {
    params.set(key, value);
  } else {
    params.delete(key);
  }
  writeSearchParams(params);
}

function updateYearParam(year: number) {
  const params = new URLSearchParams(window.location.search);
  params.set("year", String(year));
  if (params.get("compare") === String(year)) {
    params.delete("compare");
  }
  writeSearchParams(params);
}

function writeSearchParams(params: URLSearchParams) {
  const query = params.toString();
  const url = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
  window.history.replaceState(null, "", url);
}

function pointKey(year: number, category: string) {
  return `${year}:${category}`;
}

function formatCompactCurrency(value: number, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

type NationalOverviewProps = {
  data: NationalDashboardData;
};

export function NationalOverview({ data }: NationalOverviewProps) {
  const minYear = data.years[0];
  const maxYear = data.years[data.years.length - 1];
  if (minYear === undefined || maxYear === undefined) {
    throw new Error("National Eurostat series contain no annual observations.");
  }

  const params = useSearchParams();
  const locale = useLocale();
  const t = useTranslations("overview");
  const controls = useTranslations("controls");
  const cofog = useTranslations("cofog");
  const [isPlaying, setIsPlaying] = useState(false);

  const requestedYear = Number(params.get("year"));
  const defaultYear = data.years.includes(2024) ? 2024 : maxYear;
  const selectedYear =
    Number.isInteger(requestedYear) &&
    requestedYear >= minYear &&
    requestedYear <= maxYear
      ? requestedYear
      : defaultYear;
  const requestedFlow = params.get("flow");
  const flow: MainFlow =
    requestedFlow === "revenue" ||
    requestedFlow === "balance" ||
    requestedFlow === "debt"
      ? requestedFlow
      : "expense";
  const requestedCompareYear = Number(params.get("compare"));
  const comparisonYear =
    Number.isInteger(requestedCompareYear) &&
    data.years.includes(requestedCompareYear) &&
    requestedCompareYear !== selectedYear
      ? requestedCompareYear
      : undefined;
  const topCategories = data.categories.filter((category) =>
    /^GF\d{2}$/.test(category.sourceCode),
  );
  const requestedCategory = params.get("category");
  const selectedCategory =
    requestedCategory &&
    (requestedCategory === "TOTAL" ||
      topCategories.some(
        (category) => category.sourceCode === requestedCategory,
      ))
      ? requestedCategory
      : "TOTAL";
  const getCategoryLabel = (
    category: NationalDashboardData["categories"][number],
  ) => {
    if (
      locale === "nl" &&
      /^GF\d{2}$/.test(category.sourceCode) &&
      cofog.has(category.sourceCode)
    ) {
      return cofog(category.sourceCode);
    }

    if (locale === "en") {
      return category.labels.en ?? category.labels.fr;
    }
    if (locale === "de") {
      return category.labels.de ?? category.labels.fr;
    }

    return category.labels.fr;
  };

  const pointsByKey = useMemo(
    () =>
      new Map(
        data.points.map((point) => [
          pointKey(point.year, point.category),
          point,
        ]),
      ),
    [data.points],
  );

  useEffect(() => {
    if (!isPlaying) {
      return;
    }

    const nextYear = data.years[data.years.indexOf(selectedYear) + 1];
    if (nextYear === undefined) {
      setIsPlaying(false);
      return;
    }

    const timer = window.setTimeout(() => updateYearParam(nextYear), 900);
    return () => window.clearTimeout(timer);
  }, [data.years, isPlaying, selectedYear]);

  const selectedPoint = pointsByKey.get(
    pointKey(selectedYear, flowCategories[flow]),
  );
  const comparisonPoint =
    comparisonYear === undefined
      ? undefined
      : pointsByKey.get(pointKey(comparisonYear, flowCategories[flow]));
  const trendData: EvolutionDatum[] = Array.from(
    { length: maxYear - minYear + 1 },
    (_, index) => {
      const year = minYear + index;
      const point = pointsByKey.get(pointKey(year, flowCategories[flow]));
      return {
        year,
        amountEUR: point?.amountEUR ?? null,
        statusCode: point?.statusCode,
      };
    },
  );

  const sourceForFlow = (selectedFlow: MainFlow) => {
    const source = data.sources[sourceIds[selectedFlow]];
    if (!source) {
      throw new Error(`Missing Eurostat source metadata for ${selectedFlow}.`);
    }
    return source;
  };
  const cofogSource = data.sources["gov_10a_exp:COFOG"];
  if (!cofogSource) {
    throw new Error("Missing Eurostat metadata for the COFOG series.");
  }

  const cofogPointByKey = useMemo(
    () =>
      new Map(
        data.points
          .filter((point) => point.category.startsWith("GF"))
          .map((point) => [pointKey(point.year, point.category), point]),
      ),
    [data.points],
  );
  const treemapData: FunctionDatum[] = data.categories
    .filter((category) =>
      selectedCategory === "TOTAL"
        ? /^GF\d{2}$/.test(category.sourceCode)
        : category.sourceCode.length > selectedCategory.length &&
          category.sourceCode.startsWith(selectedCategory),
    )
    .flatMap((category) => {
      const point = cofogPointByKey.get(
        pointKey(selectedYear, category.sourceCode),
      );
      if (!point) {
        return [];
      }

      const comparisonPoint =
        comparisonYear === undefined
          ? undefined
          : cofogPointByKey.get(
              pointKey(comparisonYear, category.sourceCode),
            );

      return [
        {
          code: category.sourceCode,
          label: getCategoryLabel(category),
          amountEUR: point.amountEUR,
          statusCode: point.statusCode,
          comparisonAmountEUR: comparisonPoint?.amountEUR,
          hasChildren: data.categories.some(
            (candidate) =>
              candidate.sourceCode.length > category.sourceCode.length &&
              candidate.sourceCode.startsWith(category.sourceCode),
          ),
        },
      ];
    });

  const selectedCategoryOption = topCategories.find(
    (category) => category.sourceCode === selectedCategory,
  );
  const selectedCategoryLabel =
    selectedCategory === "TOTAL" || selectedCategoryOption === undefined
      ? t("allFunctions")
      : getCategoryLabel(selectedCategoryOption);
  const selectedMetric = controls(flow);
  const lastCofogYear = data.cofogYears[data.cofogYears.length - 1];

  function selectYear(year: number) {
    updateYearParam(year);
  }

  function selectMetric(nextFlow: string) {
    if (
      nextFlow === "expense" ||
      nextFlow === "revenue" ||
      nextFlow === "balance" ||
      nextFlow === "debt"
    ) {
      updateSearchParam("flow", nextFlow);
    }
  }

  function selectCategory(category: string) {
    updateSearchParam("category", category);
  }

  function renderMetricCard(metric: MainFlow) {
    const point = pointsByKey.get(
      pointKey(selectedYear, flowCategories[metric]),
    );
    const comparison =
      comparisonYear === undefined
        ? undefined
        : pointsByKey.get(
            pointKey(comparisonYear, flowCategories[metric]),
          );
    const source = sourceForFlow(metric);
    const infoText =
      metric === "balance"
        ? t("balanceDefinition")
        : metric === "debt"
          ? t("debtDefinition")
          : t("nationalScope");
    const difference =
      point && comparison ? point.amountEUR - comparison.amountEUR : undefined;
    const differenceSign =
      difference === undefined || difference === 0
        ? ""
        : difference > 0
          ? "+"
          : "−";

    return (
      <article className={`kpi-card${flow === metric ? " kpi-card-selected" : ""}`} key={metric}>
        <button
          type="button"
          className="kpi-select"
          aria-label={t("selectInflationMetric", { metric: t(flowTitleKeys[metric]) })}
          aria-pressed={flow === metric}
          aria-controls="inflation-panel"
          onClick={() => selectMetric(metric)}
        />
        <div className="kpi-card-heading">
          <h2>{t(flowTitleKeys[metric])}</h2>
          <details className="metric-info">
            <summary aria-label={t("whyThisNumber")}>ℹ️</summary>
            <p>{infoText}</p>
          </details>
        </div>
        <p className="kpi-year">{selectedYear}</p>
        {point ? (
          <p className="kpi-value">
            {formatCompactCurrency(point.amountEUR, locale)}
          </p>
        ) : (
          <p className="kpi-value kpi-missing">{t("dataUnavailable")}</p>
        )}
        {point?.statusCode === "p" ? (
          <span className="provisional-badge">{t("provisional")}</span>
        ) : null}
        {difference !== undefined ? (
          <p className="kpi-difference">
            <span>
              {t("compareDifference", { year: comparisonYear ?? selectedYear })}
            </span>
            <strong>
              {differenceSign}
              {formatCompactCurrency(Math.abs(difference), locale)}
            </strong>
          </p>
        ) : comparisonYear !== undefined ? (
          <p className="kpi-difference">{t("dataUnavailable")}</p>
        ) : null}
        <SourceAttribution source={source} retrievedAt={data.generatedAt} />
      </article>
    );
  }

  const selectedFlowPoint = selectedPoint;
  const selectedComparePoint = comparisonPoint;
  const equivalent = selectedPoint
    ? inflationEquivalent(inflation, selectedPoint.amountEUR, selectedYear)
    : undefined;

  return (
    <div className="overview-dashboard">
      <section className="dashboard-controls" aria-label={controls("title")}>
        <div className="dashboard-controls-heading">
          <div>
            <p className="eyebrow">{controls("title")}</p>
            <h2>{t("evolutionTitle")}</h2>
          </div>
          <span className="year-readout" aria-live="polite">
            {selectedYear}
          </span>
        </div>

        <div className="dashboard-control-grid">
          <div className="control-field year-slider-field">
            <label htmlFor="national-year">{controls("year")}</label>
            <input
              id="national-year"
              type="range"
              min={minYear}
              max={maxYear}
              step={1}
              value={selectedYear}
              aria-valuetext={String(selectedYear)}
              onChange={(event) => selectYear(Number(event.target.value))}
            />
            <div className="range-boundaries" aria-hidden="true">
              <span>{minYear}</span>
              <span>{maxYear}</span>
            </div>
          </div>

          <div className="control-field">
            <label htmlFor="national-flow">{controls("metric")}</label>
            <select
              id="national-flow"
              value={flow}
              onChange={(event) => selectMetric(event.target.value)}
            >
              <option value="expense">{controls("expense")}</option>
              <option value="revenue">{controls("revenue")}</option>
              <option value="balance">{controls("balance")}</option>
              <option value="debt">{controls("debt")}</option>
            </select>
          </div>

          <div className="control-field">
            <label htmlFor="national-compare">{controls("compare")}</label>
            <select
              id="national-compare"
              value={comparisonYear ?? ""}
              onChange={(event) =>
                updateSearchParam("compare", event.target.value)
              }
            >
              <option value="">{controls("noComparison")}</option>
              {data.years
                .filter((year) => year !== selectedYear)
                .map((year) => (
                  <option value={year} key={year}>
                    {year}
                  </option>
                ))}
            </select>
          </div>

          <div className="control-field">
            <label htmlFor="national-category">{controls("category")}</label>
            <select
              id="national-category"
              value={selectedCategory}
              onChange={(event) => selectCategory(event.target.value)}
            >
              <option value="TOTAL">{t("allFunctions")}</option>
              {topCategories.map((category) => (
                <option value={category.sourceCode} key={category.sourceCode}>
                  {getCategoryLabel(category)}
                </option>
              ))}
            </select>
          </div>

          <Button
            type="button"
            variant="outline"
            className="play-button"
            aria-label={isPlaying ? controls("pause") : controls("play")}
            title={isPlaying ? controls("pause") : controls("play")}
            onClick={() => setIsPlaying((playing) => !playing)}
          >
            {isPlaying ? (
              <Pause aria-hidden="true" />
            ) : (
              <Play aria-hidden="true" />
            )}
            {isPlaying ? controls("pause") : controls("play")}
          </Button>
        </div>
      </section>

      <p className="muted-copy">{t("inflationSelectHint")}</p>
      <section className="kpi-grid" aria-label={t("nationalScope")}>
        {(["expense", "revenue", "balance", "debt"] as const).map(
          renderMetricCard,
        )}
      </section>

      <section id="inflation-panel" className="chart-panel inflation-panel" aria-labelledby="inflation-title">
        <p className="eyebrow">{selectedYear}</p>
        <h2 id="inflation-title">{t("inflationTitle")}</h2>
        <div aria-live="polite" aria-atomic="true">
        {selectedPoint && equivalent ? (
          <>
            <p className="inflation-result">
              {t("inflationEquivalent", {
                metric: selectedMetric,
                amount: formatCompactCurrency(selectedPoint.amountEUR, locale),
                year: selectedYear,
                adjusted: formatCompactCurrency(equivalent.amount, locale),
                referenceYear: equivalent.referenceYear,
              })}
            </p>
            <p className="muted-copy">{t("inflationIndices", {
              index: new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(equivalent.sourceIndex),
              referenceIndex: new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(equivalent.referenceIndex),
              year: selectedYear,
              referenceYear: equivalent.referenceYear,
            })}</p>
            {equivalent.provisional ? <span className="provisional-badge">{t("provisional")}</span> : null}
          </>
        ) : <p className="notice" role="status">{t("inflationUnavailable")}</p>}
        </div>
        <p className="muted-copy">{t("inflationMethod")}</p>
        {flow === "debt" ? <p className="muted-copy">{t("inflationDebtNote")}</p> : null}
        <SourceAttribution source={inflation.source} retrievedAt={inflation.generatedAt} />
      </section>

      <FederalGovernments year={selectedYear} />
      <FederalBudget year={selectedYear} />

      <p className="method-note">
        {t("unsupportedMetrics")}{" "}
        <Link href="/methodologie">{t("whyThisNumber")}</Link>
      </p>

      <div className="national-chart-grid">
        <NationalEvolutionChart
          data={trendData}
          flowLabel={selectedMetric}
          selectedYear={selectedYear}
          selectedAmountEUR={selectedFlowPoint?.amountEUR}
          comparisonYear={comparisonYear}
          comparisonAmountEUR={selectedComparePoint?.amountEUR}
          source={sourceForFlow(flow)}
          retrievedAt={data.generatedAt}
        />
        {selectedYear > (lastCofogYear ?? selectedYear) &&
        treemapData.length === 0 ? (
          <section className="chart-panel" aria-labelledby="cofog-title">
            <div className="chart-heading">
              <div>
                <p className="eyebrow">{selectedYear}</p>
                <h2 id="cofog-title">{t("distributionTitle")}</h2>
              </div>
            </div>
            <p className="notice" role="status">
              {t("cofogUnavailable", {
                year: selectedYear,
                lastYear: lastCofogYear ?? "—",
              })}
            </p>
            <SourceAttribution
              source={cofogSource}
              retrievedAt={data.generatedAt}
            />
          </section>
        ) : (
          <NationalCofogTreemap
            data={treemapData}
            selectedCategory={selectedCategory}
            selectedCategoryLabel={selectedCategoryLabel}
            selectedYear={selectedYear}
            comparisonYear={comparisonYear}
            source={cofogSource}
            retrievedAt={data.generatedAt}
            onSelectCategory={selectCategory}
          />
        )}
      </div>
      <NationalRevenueBreakdown year={selectedYear} comparisonYear={comparisonYear} />
    </div>
  );
}
