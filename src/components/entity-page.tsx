"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Link } from "@/i18n/navigation";
import { serializeCsvExport, serializeJsonExport } from "@/data/exports";
import type {
  EntityPageType,
  EntityDirectoryEntry,
  EntityFinancePageData,
} from "@/data/entity-pages";
import type { WalloniaMapObservation } from "@/data/wallonia-map";
import {
  walloniaMapDataSchema,
  type WalloniaMapData,
} from "@/data/wallonia-map";
import { SourceAttribution } from "./source-attribution";

const municipalityIndicatorByMetric = {
  expense: "811501-1",
  revenue: "811500-1",
  debt: "811506-0",
} as const;

type EntityMetric = keyof typeof municipalityIndicatorByMetric;

const provinceIndicatorByMetric: Partial<Record<EntityMetric, string>> = {
  expense: "811503-1",
  revenue: "811502-1",
};

function indicatorForEntity(type: EntityPageType, metric: EntityMetric) {
  if (type === "province") {
    return provinceIndicatorByMetric[metric];
  }
  if (type === "commune") {
    return municipalityIndicatorByMetric[metric];
  }
  return undefined;
}

function displayName(
  names: EntityDirectoryEntry["names"],
  locale: string,
  fallback: string,
) {
  return names[locale as keyof typeof names] ?? names.fr ?? fallback;
}

function routeHref(type: EntityDirectoryEntry["type"], niCode: string) {
  return `/${type}/${niCode}` as const;
}

function updateEntityParams(updates: Record<string, string | undefined>) {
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

function formatAmount(value: number, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 1,
  }).format(value);
}

function exportEntityObservations(
  observations: WalloniaMapObservation[],
  sources: EntityFinancePageData["sources"],
  niCode: string,
  format: "csv" | "json",
) {
  const rows = observations.map((observation) => {
    const source = sources[observation.sourceIndicatorId];
    if (!source) {
      throw new Error(
        `Missing source metadata for ${observation.sourceIndicatorId}.`,
      );
    }

    return {
      niCode: observation.niCode,
      entityType: observation.entityType,
      year: observation.year,
      sourceIndicatorId: observation.sourceIndicatorId,
      amountEURPerCapita: observation.amountEURPerCapita,
      unit: "EUR_PER_CAPITA",
      accountingBasis: "local-accounts",
      source: source.publisher,
      sourceUrl: source.sourceUrl,
      sourceUpdatedAt: source.sourceUpdatedAt,
      retrievedAt: source.retrievedAt,
    };
  });
  const content =
    format === "json" ? serializeJsonExport(rows) : serializeCsvExport(rows);
  const blob = new Blob([content], {
    type: format === "json" ? "application/json" : "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `finances-locales-${niCode}.${format}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function HistoryTable({
  observations,
  locale,
  title,
}: {
  observations: WalloniaMapObservation[];
  locale: string;
  title: string;
}) {
  const t = useTranslations("entity");
  const sorted = [...observations].sort((left, right) => left.year - right.year);
  if (sorted.length === 0) {
    return null;
  }

  const amounts = sorted.map(({ amountEURPerCapita }) => amountEURPerCapita);
  const minimum = Math.min(...amounts);
  const span = Math.max(...amounts) - minimum || 1;
  const points = sorted
    .map((observation, index) => {
      const x = sorted.length === 1 ? 140 : (index / (sorted.length - 1)) * 280;
      const y = 72 - ((observation.amountEURPerCapita - minimum) / span) * 64;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <section className="entity-history" aria-labelledby="entity-history-title">
      <h2 id="entity-history-title">{title}</h2>
      <svg
        viewBox="0 0 280 84"
        role="img"
        aria-label={`${title} ${sorted[0]?.year ?? ""}–${sorted[sorted.length - 1]?.year ?? ""}`}
      >
        <polyline
          points={points}
          fill="none"
          stroke="var(--brand)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="data-table-scroll">
        <table>
          <caption>{t("historyTableCaption")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("year")}</th>
              <th scope="col">{t("amountPerCapita")}</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((observation) => (
              <tr key={`${observation.year}:${observation.sourceIndicatorId}`}>
                <th scope="row">{observation.year}</th>
                <td>{formatAmount(observation.amountEURPerCapita, locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function MunicipalityComparison({
  niCode,
  name,
  peers,
  metric,
  year,
  sources,
  retrievedAt,
}: {
  niCode: string;
  name: string;
  peers: EntityDirectoryEntry[];
  metric: EntityMetric;
  year: number;
  sources: EntityFinancePageData["sources"];
  retrievedAt: string;
}) {
  const locale = useLocale();
  const t = useTranslations("entity");
  const params = useSearchParams();
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [data, setData] = useState<WalloniaMapData>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const selectedCodes = useMemo(() => {
    const availableCodes = new Set([niCode, ...peers.map((peer) => peer.niCode)]);
    const requestedCodes = (params.get("entities") ?? "")
      .split(",")
      .filter((code) => availableCodes.has(code));
    return requestedCodes.length > 0 ? [...new Set(requestedCodes)] : [niCode];
  }, [niCode, params, peers]);

  useEffect(() => {
    if (!isOpen || data) {
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(undefined);
    fetch("/data/wallonia-map.json", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return walloniaMapDataSchema.parse(await response.json());
      })
      .then(setData)
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : String(cause));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [data, isOpen]);

  const normalizedSearch = search
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();
  const matchingPeers = [...peers]
    .sort((left, right) =>
      displayName(left.names, locale, left.niCode).localeCompare(
        displayName(right.names, locale, right.niCode),
        locale,
      ),
    )
    .filter((peer) =>
      `${displayName(peer.names, locale, peer.niCode)} ${peer.niCode}`
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .toLocaleLowerCase()
        .includes(normalizedSearch),
    );
  const selectedRows = selectedCodes.flatMap((code) => {
    const peer = peers.find((entry) => entry.niCode === code);
    const entityName =
      code === niCode
        ? name
        : peer
          ? displayName(peer.names, locale, peer.niCode)
          : code;
    const observation = data?.observations.find(
      (candidate) =>
        candidate.entityType === "municipality" &&
        candidate.niCode === code &&
        candidate.sourceIndicatorId === municipalityIndicatorByMetric[metric] &&
        candidate.year === year,
    );
    return [{ code, entityName, observation }];
  });
  const source = sources[municipalityIndicatorByMetric[metric]];
  if (!source) {
    throw new Error(
      `Missing source metadata for ${municipalityIndicatorByMetric[metric]}.`,
    );
  }

  function toggleMunicipality(code: string, checked: boolean) {
    const nextCodes = checked
      ? [...selectedCodes, code]
      : selectedCodes.filter((selectedCode) => selectedCode !== code);
    updateEntityParams({
      entities:
        nextCodes.length > 1 ? [...new Set(nextCodes)].join(",") : undefined,
    });
  }

  return (
    <section className="entity-comparison" aria-labelledby="municipality-comparison-title">
      <h2 id="municipality-comparison-title">{t("municipalityCompareTitle")}</h2>
      <p>{t("municipalityCompareNote")}</p>
      {!isOpen ? (
        <button
          className="map-action-button"
          type="button"
          onClick={() => setIsOpen(true)}
        >
          {t("openMunicipalityComparison")}
        </button>
      ) : (
        <>
          <div className="control-field">
            <label htmlFor="municipality-comparison-search">
              {t("searchMunicipalities")}
            </label>
            <input
              id="municipality-comparison-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <fieldset className="municipality-comparison-options">
            <legend>{t("selectMunicipalities")}</legend>
            <label>
              <input type="checkbox" checked disabled />
              {name}
            </label>
            {matchingPeers.map((peer) => (
              <label key={peer.niCode}>
                <input
                  type="checkbox"
                  checked={selectedCodes.includes(peer.niCode)}
                  onChange={(event) =>
                    toggleMunicipality(peer.niCode, event.target.checked)
                  }
                />
                <Link href={routeHref(peer.type, peer.niCode)}>
                  {displayName(peer.names, locale, peer.niCode)}
                </Link>
              </label>
            ))}
            {matchingPeers.length === 0 ? <p>{t("noMunicipalityResults")}</p> : null}
          </fieldset>
          {loading ? (
            <p className="notice" role="status">{t("comparisonLoading")}</p>
          ) : null}
          {error ? (
            <p className="notice" role="alert">
              {t("comparisonError", { message: error })}
            </p>
          ) : null}
          {data && selectedRows.length > 0 ? (
            <>
              <div className="data-table-scroll">
                <table>
                  <caption>{t("municipalityCompareTitle")} · {year}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t("municipalityColumn")}</th>
                      <th scope="col">{t("amountPerCapita")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedRows.map(({ code, entityName, observation }) => (
                      <tr key={code}>
                        <th scope="row">{entityName}</th>
                        <td>
                          {observation
                            ? formatAmount(
                                observation.amountEURPerCapita,
                                locale,
                              )
                            : t("noObservation")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <SourceAttribution source={source} retrievedAt={retrievedAt} />
            </>
          ) : null}
          <button
            className="map-action-button"
            type="button"
            onClick={() => setIsOpen(false)}
          >
            {t("closeMunicipalityComparison")}
          </button>
        </>
      )}
    </section>
  );
}

export function EntityPage({ data }: { data: EntityFinancePageData }) {
  const locale = useLocale();
  const t = useTranslations("entity");
  const mapT = useTranslations("map");
  const params = useSearchParams();
  const { feature, type } = data;
  const niCode = feature.properties.niCode;
  const name = displayName(
    feature.properties.names,
    locale,
    feature.properties.sourceName ?? niCode,
  );
  const availableMetrics = useMemo(
    () => {
      if (type === "region") {
        return [];
      }
      const indicatorMap =
        type === "province"
          ? provinceIndicatorByMetric
          : municipalityIndicatorByMetric;
      return (["expense", "revenue", "debt"] as const).filter((metric) => {
        const indicatorId = indicatorMap[metric];
        return (
          indicatorId !== undefined &&
          data.observations.some(
            (observation) => observation.sourceIndicatorId === indicatorId,
          )
        );
      });
    },
    [data.observations, type],
  );
  const requestedMetric = params.get("metric");
  const metric: EntityMetric =
    requestedMetric &&
    (["expense", "revenue", "debt"] as const).includes(
      requestedMetric as EntityMetric,
    ) &&
    availableMetrics.includes(requestedMetric as EntityMetric)
      ? (requestedMetric as EntityMetric)
      : availableMetrics[0] ?? "expense";
  const indicatorId = indicatorForEntity(type, metric);
  const metricObservations = indicatorId
    ? data.observations.filter(
        (observation) => observation.sourceIndicatorId === indicatorId,
      )
    : [];
  const years = [...new Set(metricObservations.map(({ year }) => year))].sort(
    (left, right) => left - right,
  );
  const requestedYear = Number(params.get("year"));
  const year =
    Number.isInteger(requestedYear) && years.includes(requestedYear)
      ? requestedYear
      : years[years.length - 1];
  const selectedObservation = metricObservations.find(
    (observation) => observation.year === year,
  );
  const peerCode = params.get("compare");
  const selectedPeer = data.provincePeers.find(
    (peer) => peer.niCode === peerCode && peer.niCode !== niCode,
  );
  const comparisonIndicatorId =
    type === "commune" ? provinceIndicatorByMetric[metric] : indicatorId;
  const comparisonObservation =
    type === "commune" && comparisonIndicatorId
      ? data.comparisonObservations.find(
          (observation) =>
            observation.sourceIndicatorId === comparisonIndicatorId &&
            observation.year === year,
        )
      : type === "province" && selectedPeer
        ? data.comparisonObservations.find(
            (observation) =>
              observation.niCode === selectedPeer.niCode &&
              observation.sourceIndicatorId === indicatorId &&
              observation.year === year,
          )
        : undefined;
  const comparisonName =
    type === "commune"
      ? data.provincePeers.find(
          (peer) => peer.niCode === feature.properties.parentNiCode,
        )
      : selectedPeer;
  const currentSource = indicatorId ? data.sources[indicatorId] : undefined;
  const comparisonSource = comparisonObservation
    ? data.sources[comparisonObservation.sourceIndicatorId]
    : undefined;
  const difference =
    selectedObservation && comparisonObservation
      ? selectedObservation.amountEURPerCapita -
        comparisonObservation.amountEURPerCapita
      : undefined;
  const history =
    type === "province"
      ? metricObservations
      : [];
  const mapMetricLabel = mapT(metric);

  return (
    <div className="page-stack">
      <section className="entity-hero" aria-labelledby="entity-title">
        <p className="eyebrow">{t(type)}</p>
        <h1 id="entity-title">{name}</h1>
        <p className="map-entity-code">NIS {niCode}</p>
        <p>{t("scopeDescription")}</p>
      </section>

      <section className="entity-controls" aria-label={t("controls")}>
        <div className="control-field">
          <label htmlFor="entity-metric">{t("metric")}</label>
          <select
            id="entity-metric"
            value={metric}
            disabled={availableMetrics.length === 0}
            onChange={(event) => {
              const nextMetric = event.target.value as EntityMetric;
              const nextIndicator = indicatorForEntity(type, nextMetric);
              const nextYear =
                nextIndicator
                  ? data.observations
                  .filter(
                    (observation) =>
                      observation.sourceIndicatorId === nextIndicator,
                  )
                  .map(({ year: observationYear }) => observationYear)
                  .sort((left, right) => left - right)
                  .at(-1)
                  : undefined;
              updateEntityParams({
                metric: nextMetric,
                year: nextYear === undefined ? undefined : String(nextYear),
              });
            }}
          >
            {availableMetrics.map((option) => (
              <option value={option} key={option}>
                {mapT(option)}
              </option>
            ))}
            {availableMetrics.length === 0 ? (
              <option value="expense">{mapT("expense")}</option>
            ) : null}
          </select>
        </div>
        {years.length > 0 ? (
          <div className="control-field">
            <label htmlFor="entity-year">{t("year")}</label>
            <select
              id="entity-year"
              value={year}
              onChange={(event) =>
                updateEntityParams({ year: event.target.value })
              }
            >
              {years.map((availableYear) => (
                <option value={availableYear} key={availableYear}>
                  {availableYear}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        {type === "province" && data.provincePeers.length > 1 ? (
          <div className="control-field">
            <label htmlFor="entity-compare">{t("compareProvince")}</label>
            <select
              id="entity-compare"
              value={selectedPeer?.niCode ?? ""}
              onChange={(event) =>
                updateEntityParams({
                  compare: event.target.value || undefined,
                })
              }
            >
              <option value="">{t("noComparison")}</option>
              {data.provincePeers
                .filter((peer) => peer.niCode !== niCode)
                .map((peer) => (
                  <option value={peer.niCode} key={peer.niCode}>
                    {displayName(peer.names, locale, peer.niCode)}
                  </option>
                ))}
            </select>
          </div>
        ) : null}
        <div className="entity-export-actions">
          <button
            className="map-action-button"
            type="button"
            disabled={data.observations.length === 0}
            onClick={() =>
              exportEntityObservations(
                data.observations,
                data.sources,
                niCode,
                "csv",
              )
            }
          >
            {t("exportCsv")}
          </button>
          <button
            className="map-action-button"
            type="button"
            disabled={data.observations.length === 0}
            onClick={() =>
              exportEntityObservations(
                data.observations,
                data.sources,
                niCode,
                "json",
              )
            }
          >
            {t("exportJson")}
          </button>
        </div>
      </section>

      {selectedObservation ? (
        <section className="entity-summary" aria-live="polite">
          <div className="entity-value-card">
            <p>{mapMetricLabel}</p>
            <strong>{formatAmount(selectedObservation.amountEURPerCapita, locale)}</strong>
            <span>
              {year} · {mapT("perCapita")}
            </span>
          </div>
          {comparisonObservation && comparisonName ? (
            <div className="entity-value-card">
              <p>
                {t("publishedComparison", {
                  entity: displayName(comparisonName.names, locale, comparisonName.niCode),
                })}
              </p>
              <strong>
                {formatAmount(
                  comparisonObservation.amountEURPerCapita,
                  locale,
                )}
              </strong>
              {difference !== undefined ? (
                <span>
                  {t("difference")}: {difference > 0 ? "+" : ""}
                  {formatAmount(difference, locale)}
                </span>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : type === "region" ? (
        <p className="notice" role="status">
          {t("noRegionalData")}
        </p>
      ) : (
        <p className="notice" role="status">
          {t("noData")}
        </p>
      )}

      {type === "commune" ? (
        <p className="method-note">{t("communeHistoryLimit")}</p>
      ) : null}
      {type === "province" ? (
        <HistoryTable
          observations={history}
          locale={locale}
          title={t("historyTitle", { metric: mapMetricLabel })}
        />
      ) : null}
      {selectedObservation && currentSource ? (
        <SourceAttribution
          source={currentSource}
          retrievedAt={data.retrievedAt}
        />
      ) : null}
      {comparisonObservation && comparisonSource ? (
        <SourceAttribution
          source={comparisonSource}
          retrievedAt={data.retrievedAt}
        />
      ) : null}

      {type === "commune" ? (
        <p className="method-note">{t("provinceComparisonLimit")}</p>
      ) : null}
      {type === "commune" &&
      selectedObservation &&
      data.municipalPeers.length > 0 ? (
        <MunicipalityComparison
          niCode={niCode}
          name={name}
          peers={data.municipalPeers}
          metric={metric}
          year={year}
          sources={data.sources}
          retrievedAt={data.retrievedAt}
        />
      ) : null}
      {type === "province" ? (
        <p className="method-note">{t("provinceComparisonExplanation")}</p>
      ) : null}
      <p className="method-note">{t("accountingNote")}</p>

      {data.children.length > 0 ? (
        <section className="entity-children" aria-labelledby="entity-children-title">
          <h2 id="entity-children-title">{t("childrenTitle", { entity: t(type) })}</h2>
          <ul>
            {data.children.map((child) => (
              <li key={`${child.type}:${child.niCode}`}>
                <Link href={routeHref(child.type, child.niCode)}>
                  {displayName(child.names, locale, child.niCode)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
