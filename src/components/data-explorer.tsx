"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Link } from "@/i18n/navigation";
import {
  normalizedDatasetSchema,
  type NormalizedDataset,
  type NormalizedObservation,
} from "@/data/schema";
import { serializeCsvExport, serializeJsonExport } from "@/data/exports";
import type { EntityDirectoryEntry } from "@/data/entity-pages";

type DatasetId = "national" | "local";
type SortKey = "year" | "entity" | "category" | "amount";
type ExplorerRow = {
  observation: NormalizedObservation;
  entityLabel: string;
  categoryLabel: string;
  sourceLabel: string;
};

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();
}

function nameFor(
  names: EntityDirectoryEntry["names"],
  locale: string,
  fallback: string,
) {
  return names[locale as keyof typeof names] ?? names.fr ?? fallback;
}

function updateExplorerParams(updates: Record<string, string | undefined>) {
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(updates)) {
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
  }
  const query = params.toString();
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`,
  );
}

function formatAmount(
  observation: NormalizedObservation,
  locale: string,
) {
  const amount = observation.amountEUR ?? observation.perCapitaEUR;
  if (amount === undefined) {
    throw new Error(
      `Observation ${observation.entityId}/${observation.year} has no amount.`,
    );
  }

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: observation.unit === "EUR_PER_CAPITA" ? 1 : 0,
  }).format(amount);
}

function formatSourceDate(value: string, locale: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date);
}

function exportObservations(
  rows: ExplorerRow[],
  generatedAt: string,
  format: "csv" | "json",
) {
  const values = rows.map(({ observation, sourceLabel }) => ({
    entityId: observation.entityId,
    niCode: observation.niCode ?? "",
    entityType: observation.entityType,
    year: observation.year,
    flow: observation.flow,
    category: observation.category,
    categoryLabel: observation.categoryLabel,
    amount: observation.amountEUR ?? observation.perCapitaEUR,
    unit: observation.unit,
    accountingBasis: observation.accountingBasis,
    statusCode: observation.statusCode ?? "",
    source: sourceLabel,
    sourceUrl: observation.sourceUrl,
    sourceUpdatedAt: observation.sourceUpdatedAt,
    retrievedAt: generatedAt,
  }));
  const content =
    format === "json"
      ? serializeJsonExport(values)
      : serializeCsvExport(values);
  const blob = new Blob([content], {
    type: format === "json" ? "application/json" : "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `finances-publiques-${format}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DataExplorer({
  directory,
}: {
  directory: EntityDirectoryEntry[];
}) {
  const locale = useLocale();
  const t = useTranslations("explorer");
  const controls = useTranslations("controls");
  const params = useSearchParams();
  const requestedDataset = params.get("dataset");
  const datasetId: DatasetId =
    requestedDataset === "local" ? "local" : "national";
  const search = params.get("q") ?? "";
  const selectedFlow = params.get("flow") ?? "";
  const selectedYear = params.get("year") ?? "";
  const selectedCategory = params.get("category") ?? "";
  const selectedEntity = params.get("entity") ?? "";
  const requestedSort = params.get("sort");
  const sortKey: SortKey =
    requestedSort === "entity" ||
    requestedSort === "category" ||
    requestedSort === "amount"
      ? requestedSort
      : "year";
  const sortDirection = params.get("direction") === "asc" ? "asc" : "desc";
  const [data, setData] = useState<NormalizedDataset>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const controller = new AbortController();
    setData(undefined);
    setError(undefined);
    setLoading(true);

    fetch(`/data/${datasetId === "national" ? "national" : "wallonia-local"}.json`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return normalizedDatasetSchema.parse(await response.json());
      })
      .then((parsed) => {
        setData(parsed);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        setError(cause instanceof Error ? cause.message : String(cause));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [datasetId]);

  const entityNameByCode = useMemo(
    () =>
      new Map(
        directory.map((entry) => [
          entry.niCode,
          nameFor(entry.names, locale, entry.niCode),
        ]),
      ),
    [directory, locale],
  );
  const rows = useMemo<ExplorerRow[]>(() => {
    if (!data) {
      return [];
    }
    return data.observations.map((observation) => {
      const category = data.categories.find(
        (candidate) =>
          candidate.source === observation.source &&
          candidate.flow === observation.flow &&
          candidate.sourceCode === observation.category,
      );
      const source = data.sources.find(
        (candidate) => candidate.sourceUrl === observation.sourceUrl,
      );
      const categoryLabel =
        category?.labels[locale as keyof typeof category.labels] ??
        category?.labels.fr ??
        observation.categoryLabel;
      const entityLabel = observation.niCode
        ? entityNameByCode.get(observation.niCode) ??
          observation.entityName ??
          observation.entityId
        : observation.entityName ?? observation.entityId;

      if (!source) {
        throw new Error(
          `Missing source metadata for ${observation.sourceUrl}.`,
        );
      }

      return {
        observation,
        entityLabel,
        categoryLabel,
        sourceLabel: source.publisher,
      };
    });
  }, [data, entityNameByCode, locale]);

  const availableFlows = [...new Set(rows.map(({ observation }) => observation.flow))];
  const availableYears = [
    ...new Set(rows.map(({ observation }) => observation.year)),
  ].sort((left, right) => left - right);
  const availableEntities = useMemo(() => {
    const entities = [
      ...new Map(
        rows.map(({ observation }) => [
          observation.niCode ?? observation.entityId,
          observation,
        ]),
      ).values(),
    ];
    const label = (entity: NormalizedObservation) =>
      (entity.niCode && entityNameByCode.get(entity.niCode)) ??
      entity.entityName ??
      entity.entityId;

    return entities.sort((left, right) =>
      label(left).localeCompare(label(right), locale),
    );
  }, [entityNameByCode, locale, rows]);
  const selectedCategoryRows = rows.filter(
    ({ observation }) =>
      !selectedFlow || observation.flow === selectedFlow,
  );
  const availableCategories = [
    ...new Map(
      selectedCategoryRows.map(({ observation, categoryLabel }) => [
        observation.category,
        categoryLabel,
      ]),
    ),
  ];

  const filteredRows = rows.filter(({ observation, entityLabel, categoryLabel }) => {
    if (selectedFlow && observation.flow !== selectedFlow) return false;
    if (selectedYear && String(observation.year) !== selectedYear) return false;
    if (selectedCategory && observation.category !== selectedCategory) return false;
    if (
      selectedEntity &&
      (observation.niCode ?? observation.entityId) !== selectedEntity
    ) {
      return false;
    }
    if (search) {
      const searchable = normalizeSearch(
        [
          entityLabel,
          observation.niCode,
          observation.entityId,
          observation.category,
          categoryLabel,
          observation.year,
        ]
          .filter(Boolean)
          .join(" "),
      );
      if (!searchable.includes(normalizeSearch(search))) return false;
    }
    return true;
  });

  const sortedRows = [...filteredRows].sort((left, right) => {
    let comparison = 0;
    if (sortKey === "year") {
      comparison = left.observation.year - right.observation.year;
    } else if (sortKey === "entity") {
      comparison = left.entityLabel.localeCompare(right.entityLabel, locale);
    } else if (sortKey === "category") {
      comparison = left.categoryLabel.localeCompare(right.categoryLabel, locale);
    } else {
      comparison =
        (left.observation.amountEUR ?? left.observation.perCapitaEUR ?? 0) -
        (right.observation.amountEUR ?? right.observation.perCapitaEUR ?? 0);
    }
    return sortDirection === "asc" ? comparison : -comparison;
  });
  const displayedRows = sortedRows.slice(0, 100);
  const entityResults = search
    ? directory
        .filter((entry) => {
          const label = nameFor(entry.names, locale, entry.niCode);
          const value = normalizeSearch(`${label} ${entry.niCode}`);
          return value.includes(normalizeSearch(search));
        })
        .slice(0, 8)
    : [];
  const flowLabel = (flow: string) => {
    if (
      flow === "expense" ||
      flow === "revenue" ||
      flow === "balance" ||
      flow === "debt"
    ) {
      return controls(flow);
    }
    return flow;
  };
  const levelLabel = (entityType: string) => {
    if (
      entityType === "country" ||
      entityType === "region" ||
      entityType === "province" ||
      entityType === "municipality"
    ) {
      return controls(entityType);
    }
    return entityType;
  };

  function sortBy(nextKey: SortKey) {
    const nextDirection =
      sortKey === nextKey && sortDirection === "asc" ? "desc" : "asc";
    updateExplorerParams({ sort: nextKey, direction: nextDirection });
  }

  function sortButton(key: SortKey, label: string) {
    return (
      <button
        className="table-sort-button"
        type="button"
        aria-label={t("sortBy", { column: label })}
        onClick={() => sortBy(key)}
      >
        {label}
        {sortKey === key ? (sortDirection === "asc" ? " ↑" : " ↓") : ""}
      </button>
    );
  }

  return (
    <div className="page-stack explorer-page">
      <section className="hero-panel explorer-hero" aria-labelledby="explorer-title">
        <p className="eyebrow">{controls("title")}</p>
        <h1 id="explorer-title">{t("title")}</h1>
        <p className="hero-copy">{t("description")}</p>
      </section>

      <section className="explorer-panel" aria-label={t("title")}>
        <div className="explorer-controls">
          <div className="control-field">
            <label htmlFor="explorer-dataset">{t("dataset")}</label>
            <select
              id="explorer-dataset"
              value={datasetId}
              onChange={(event) =>
                updateExplorerParams({
                  dataset: event.target.value === "local" ? "local" : undefined,
                  year: undefined,
                  flow: undefined,
                  category: undefined,
                  entity: undefined,
                })
              }
            >
              <option value="national">{t("nationalDataset")}</option>
              <option value="local">{t("localDataset")}</option>
            </select>
          </div>
          {data ? (
            <>
              <div className="control-field">
                <label htmlFor="explorer-year">{t("year")}</label>
                <select
                  id="explorer-year"
                  value={selectedYear}
                  onChange={(event) =>
                    updateExplorerParams({ year: event.target.value || undefined })
                  }
                >
                  <option value="">{t("allYears")}</option>
                  {availableYears.map((year) => (
                    <option value={year} key={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>
              <div className="control-field">
                <label htmlFor="explorer-flow">{t("flow")}</label>
                <select
                  id="explorer-flow"
                  value={selectedFlow}
                  onChange={(event) =>
                    updateExplorerParams({
                      flow: event.target.value || undefined,
                      category: undefined,
                    })
                  }
                >
                  <option value="">{t("allFlows")}</option>
                  {availableFlows.map((flow) => (
                    <option value={flow} key={flow}>
                      {flowLabel(flow)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="control-field">
                <label htmlFor="explorer-category">{t("category")}</label>
                <select
                  id="explorer-category"
                  value={selectedCategory}
                  onChange={(event) =>
                    updateExplorerParams({
                      category: event.target.value || undefined,
                    })
                  }
                >
                  <option value="">{t("allCategories")}</option>
                  {availableCategories.map(([code, label]) => (
                    <option value={code} key={code}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="control-field">
                <label htmlFor="explorer-entity">{t("entity")}</label>
                <select
                  id="explorer-entity"
                  value={selectedEntity}
                  onChange={(event) =>
                    updateExplorerParams({
                      entity: event.target.value || undefined,
                    })
                  }
                >
                  <option value="">{t("allEntities")}</option>
                  {availableEntities.map((entity) => (
                    <option
                      value={entity.niCode ?? entity.entityId}
                      key={entity.niCode ?? entity.entityId}
                    >
                      {entity.niCode
                        ? entityNameByCode.get(entity.niCode) ?? entity.entityName
                        : entity.entityName}
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : null}
          <div className="control-field explorer-search-field">
            <label htmlFor="explorer-search">{t("search")}</label>
            <input
              id="explorer-search"
              type="search"
              value={search}
              placeholder={t("searchPlaceholder")}
              onChange={(event) =>
                updateExplorerParams({ q: event.target.value || undefined })
              }
            />
          </div>
        </div>

        <p className="method-note">
          {t(datasetId === "national" ? "nationalNote" : "localNote")}
        </p>
        {loading ? (
          <p className="notice" role="status" aria-busy="true">
            {t("loading")}
          </p>
        ) : null}
        {error ? (
          <p className="notice" role="alert">
            {t("loadError", { message: error })}
          </p>
        ) : null}
        {data ? (
          <>
            <div className="explorer-results-heading">
              <p aria-live="polite">
                {t("resultsCount", { count: filteredRows.length })}
              </p>
              <div className="entity-export-actions">
                <button
                  className="map-action-button"
                  type="button"
                  disabled={filteredRows.length === 0}
                  onClick={() =>
                    exportObservations(filteredRows, data.generatedAt, "csv")
                  }
                >
                  {t("exportCsv")}
                </button>
                <button
                  className="map-action-button"
                  type="button"
                  disabled={filteredRows.length === 0}
                  onClick={() =>
                    exportObservations(filteredRows, data.generatedAt, "json")
                  }
                >
                  {t("exportJson")}
                </button>
              </div>
            </div>
            {sortedRows.length > 100 ? (
              <p className="method-note">{t("limitedRows")}</p>
            ) : null}
            {displayedRows.length > 0 ? (
              <div className="data-table-scroll">
                <table>
                  <caption>{t("title")}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{sortButton("year", t("yearColumn"))}</th>
                      <th scope="col">{sortButton("entity", t("entityColumn"))}</th>
                      <th scope="col">{t("levelColumn")}</th>
                      <th scope="col">{t("flowColumn")}</th>
                      <th scope="col">
                        {sortButton("category", t("categoryColumn"))}
                      </th>
                      <th scope="col" className="numeric-cell">
                        {sortButton("amount", t("amountColumn"))}
                      </th>
                      <th scope="col">{t("sourceColumn")}</th>
                      <th scope="col">{t("sourceUpdatedColumn")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedRows.map(
                      ({ observation, entityLabel, categoryLabel, sourceLabel }, index) => {
                        const entityEntry = observation.niCode
                          ? directory.find(
                              (entry) => entry.niCode === observation.niCode,
                            )
                          : undefined;
                        const flowUrl = entityEntry
                          ? `/${entityEntry.type}/${entityEntry.niCode}`
                          : undefined;
                        return (
                          <tr
                            key={`${observation.entityId}:${observation.year}:${observation.sourceIndicatorId}:${observation.category}:${index}`}
                          >
                            <td>{observation.year}</td>
                            <td>
                              {flowUrl ? (
                                <Link href={flowUrl}>{entityLabel}</Link>
                              ) : (
                                entityLabel
                              )}
                              {observation.niCode ? (
                                <span className="table-subtext">
                                  NIS {observation.niCode}
                                </span>
                              ) : null}
                            </td>
                            <td>{levelLabel(observation.entityType)}</td>
                            <td>{flowLabel(observation.flow)}</td>
                            <td>{categoryLabel}</td>
                            <td className="numeric-cell">
                              {formatAmount(observation, locale)}
                            </td>
                            <td>
                              <a
                                href={observation.sourceUrl}
                                target="_blank"
                                rel="noreferrer"
                              >
                                {sourceLabel} ↗
                              </a>
                            </td>
                            <td>
                              {formatSourceDate(
                                observation.sourceUpdatedAt,
                                locale,
                              )}
                            </td>
                          </tr>
                        );
                      },
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="notice" role="status">
                {t("noResults")}
              </p>
            )}
            <p className="source-attribution">
              <span>
                {t("dataRetrieved")}:{" "}
                {formatSourceDate(data.generatedAt, locale)}
              </span>
            </p>
          </>
        ) : null}
      </section>

      {search ? (
        <section className="entity-search-results" aria-labelledby="entity-search-title">
          <h2 id="entity-search-title">{t("entitySearchTitle")}</h2>
          <p>{t("entitySearchDescription")}</p>
          {entityResults.length > 0 ? (
            <ul>
              {entityResults.map((entry) => (
                <li key={`${entry.type}:${entry.niCode}`}>
                  <Link href={`/${entry.type}/${entry.niCode}`}>
                    {nameFor(entry.names, locale, entry.niCode)}
                  </Link>
                  <span>{entry.niCode}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p>{t("noEntityResults")}</p>
          )}
        </section>
      ) : null}
    </div>
  );
}
