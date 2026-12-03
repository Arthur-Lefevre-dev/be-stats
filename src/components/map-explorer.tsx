"use client";

import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "@/i18n/navigation";
import type {
  BoundaryLevel,
  MapBoundaryFeature,
  MapBoundaryFeatureCollection,
} from "@/data/map-boundaries";
import {
  getMappableBoundaryNiCodes,
  mapBoundaryFeatureCollectionSchema,
  boundaryLevelSchema,
} from "@/data/map-boundaries";
import {
  splitMapObservationsByGeometry,
  walloniaMapDataSchema,
  type WalloniaMapData,
  type WalloniaMapObservation,
} from "@/data/wallonia-map";
import { SourceAttribution } from "./source-attribution";

const LeafletFinanceMap = dynamic(() => import("./leaflet-finance-map"), {
  ssr: false,
  loading: LeafletMapLoading,
});

const metrics = ["expense", "revenue", "debt"] as const;
type MapMetric = (typeof metrics)[number];

function LeafletMapLoading() {
  const t = useTranslations("map");
  return (
    <p className="map-loading" role="status">
      {t("mapLoading")}
    </p>
  );
}

const indicatorByLevel: Record<
  BoundaryLevel,
  Record<MapMetric, string | undefined>
> = {
  region: { expense: undefined, revenue: undefined, debt: undefined },
  province: {
    expense: "811503-1",
    revenue: "811502-1",
    debt: undefined,
  },
  municipality: {
    expense: "811501-1",
    revenue: "811500-1",
    debt: "811506-0",
  },
};

const colors = ["#edf5f2", "#c8e3dc", "#8fc7bb", "#4d9f90", "#176b61"];

function updateSearchParams(updates: Record<string, string | undefined>) {
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(updates)) {
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
  }
  const query = params.toString();
  const url = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
  window.history.replaceState(null, "", url);
}

function displayName(feature: MapBoundaryFeature, locale: string) {
  const name =
    locale === "fr"
      ? feature.properties.names.fr
      : locale === "nl"
        ? feature.properties.names.nl
        : locale === "de"
          ? feature.properties.names.de
          : feature.properties.names.en;
  return name ?? feature.properties.sourceName ?? feature.properties.code;
}

function formatAmount(value: number, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(value);
}

function quantile(sorted: number[], fraction: number) {
  const index = Math.max(0, Math.ceil(sorted.length * fraction) - 1);
  return sorted[index] ?? 0;
}

function makeBreaks(values: number[]) {
  if (values.length === 0) {
    return [];
  }
  const sorted = [...values].sort((left, right) => left - right);
  return [0.2, 0.4, 0.6, 0.8, 1].map((fraction) =>
    quantile(sorted, fraction),
  );
}

async function fetchJson(url: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.json();
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function observationsFor(
  data: WalloniaMapData | undefined,
  level: BoundaryLevel,
  metric: MapMetric,
) {
  const sourceIndicatorId = indicatorByLevel[level][metric];
  if (!data || !sourceIndicatorId) {
    return [];
  }
  const entityType = level === "municipality" ? "municipality" : "province";
  return data.observations.filter(
    (observation) =>
      observation.sourceIndicatorId === sourceIndicatorId &&
      observation.entityType === entityType,
  );
}

function HistoryChart({
  observations,
  locale,
}: {
  observations: WalloniaMapObservation[];
  locale: string;
}) {
  const t = useTranslations("map");
  if (observations.length === 0) {
    return null;
  }

  const sorted = [...observations].sort((left, right) => left.year - right.year);
  const amounts = sorted.map(({ amountEURPerCapita }) => amountEURPerCapita);
  const minimum = Math.min(...amounts);
  const maximum = Math.max(...amounts);
  const span = maximum - minimum || 1;
  const points = sorted
    .map((observation, index) => {
      const x =
        sorted.length === 1 ? 140 : (index / (sorted.length - 1)) * 280;
      const y = 72 - ((observation.amountEURPerCapita - minimum) / span) * 64;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="map-history">
      <h4>{t("historicalSeries")}</h4>
      <svg
        viewBox="0 0 280 84"
        role="img"
        aria-label={`${t("historicalSeries")} ${sorted[0]?.year ?? ""}–${sorted[sorted.length - 1]?.year ?? ""}`}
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
      <details className="map-history-table">
        <summary>
          {t("yearsAvailable", {
            count: new Intl.NumberFormat(locale).format(sorted.length),
          })}
        </summary>
        <table>
          <thead>
            <tr>
              <th scope="col">{t("year")}</th>
              <th scope="col">{t("perCapita")}</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((observation) => (
              <tr key={observation.year}>
                <th scope="row">{observation.year}</th>
                <td>{formatAmount(observation.amountEURPerCapita, locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

function EntityDetails({
  feature,
  level,
  metric,
  year,
  value,
  source,
  retrievedAt,
  benchmark,
  history,
  locale,
  onChangeLevel,
}: {
  feature?: MapBoundaryFeature;
  level: BoundaryLevel;
  metric: MapMetric;
  year: number;
  value?: number;
  source?: WalloniaMapData["sources"][string];
  retrievedAt?: string;
  benchmark?: number;
  history: WalloniaMapObservation[];
  locale: string;
  onChangeLevel: (level: BoundaryLevel) => void;
}) {
  const t = useTranslations("map");

  if (!feature) {
    return (
      <section className="map-detail-panel">
        <h3>{t("details")}</h3>
        <p>{t("selectArea")}</p>
        {level === "region" ? <p>{t("noRegionalData")}</p> : null}
      </section>
    );
  }

  const name = displayName(feature, locale);
  const valueForSelectedYear =
    value !== undefined ? formatAmount(value, locale) : undefined;

  return (
    <section className="map-detail-panel" aria-live="polite">
      <h3>{t("details")}</h3>
      <h4>{name}</h4>
      <p className="map-entity-code">NIS {feature.properties.niCode}</p>
      {valueForSelectedYear ? (
        <p className="map-detail-value">
          <strong>{valueForSelectedYear}</strong>
          <span>
            {t(metric)} · {year} · €/hab.
          </span>
        </p>
      ) : (
        <p>{t("noEntityData")}</p>
      )}
      {level === "region" ? <p>{t("noRegionalData")}</p> : null}
      {level === "province" && metric === "debt" ? (
        <p>{t("notProvince")}</p>
      ) : null}
      {level === "municipality" ? (
        <p className="map-method-note">{t("noMunicipalHistory")}</p>
      ) : null}
      {history.length > 0 && level === "province" ? (
        <HistoryChart observations={history} locale={locale} />
      ) : null}
      {level === "municipality" && value !== undefined && benchmark !== undefined ? (
        <p className="map-method-note">
          {t("provinceBenchmark")} <strong>{formatAmount(benchmark, locale)}</strong>
        </p>
      ) : level === "municipality" && value !== undefined ? (
        <p className="map-method-note">{t("noProvinceBenchmark")}</p>
      ) : null}
      <Link
        className="map-action-button"
        href={
          level === "municipality"
            ? `/commune/${feature.properties.niCode}`
            : level === "province"
              ? `/province/${feature.properties.niCode}`
              : `/region/${feature.properties.niCode}`
        }
      >
        {t("entityPageLink")}
      </Link>
      {source && retrievedAt ? (
        <SourceAttribution source={source} retrievedAt={retrievedAt} />
      ) : null}
      {level === "region" ? (
        <button
          className="map-action-button"
          type="button"
          onClick={() => onChangeLevel("province")}
        >
          {t("openChildren")}
        </button>
      ) : null}
      {level === "province" ? (
        <button
          className="map-action-button"
          type="button"
          onClick={() => onChangeLevel("municipality")}
        >
          {t("exploreMunicipalities")}
        </button>
      ) : null}
    </section>
  );
}

export function MapExplorer() {
  const params = useSearchParams();
  const locale = useLocale();
  const t = useTranslations("map");
  const requestedLevel = boundaryLevelSchema.safeParse(params.get("level"));
  const level: BoundaryLevel = requestedLevel.success
    ? requestedLevel.data
    : "province";
  const requestedMetric = params.get("metric");
  const metric: MapMetric =
    requestedMetric === "revenue" || requestedMetric === "debt"
      ? requestedMetric
      : "expense";
  const [mapData, setMapData] = useState<WalloniaMapData>();
  const [mapDataError, setMapDataError] = useState<string>();
  const [mapDataLoading, setMapDataLoading] = useState(true);
  const [boundaries, setBoundaries] =
    useState<MapBoundaryFeatureCollection>();
  const [boundaryError, setBoundaryError] = useState<string>();
  const [boundaryLoading, setBoundaryLoading] = useState(true);
  const [search, setSearch] = useState("");
  const boundaryUrl =
    level === "municipality"
      ? "/data/belgium-municipalities-2024.geojson"
      : "/data/belgium-admin-2024.geojson";

  const visibleBoundaries = useMemo(
    () =>
      boundaries
        ? {
            ...boundaries,
            features: boundaries.features.filter(
              (feature) => feature.properties.level === level,
            ),
          }
        : undefined,
    [boundaries, level],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchJson("/data/wallonia-map.json", controller.signal)
      .then((payload) => setMapData(walloniaMapDataSchema.parse(payload)))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setMapDataError(errorMessage(error));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setMapDataLoading(false);
        }
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setBoundaries(undefined);
    setBoundaryError(undefined);
    setBoundaryLoading(true);

    void fetchJson(boundaryUrl, controller.signal)
      .then((payload) =>
        setBoundaries(mapBoundaryFeatureCollectionSchema.parse(payload)),
      )
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setBoundaryError(errorMessage(error));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setBoundaryLoading(false);
        }
      });

    return () => controller.abort();
  }, [boundaryUrl]);

  const indicatorId = indicatorByLevel[level][metric];
  const levelObservations = useMemo(
    () => observationsFor(mapData, level, metric),
    [level, mapData, metric],
  );
  const years = useMemo(() => {
    const available = new Set(
      levelObservations.map((observation) => observation.year),
    );
    if (level === "municipality") {
      return available.has(2024) ? [2024] : [];
    }
    return available.size > 0
      ? [...available].sort((left, right) => left - right)
      : [2024];
  }, [level, levelObservations]);
  const fallbackYear = years.includes(2024)
    ? 2024
    : (years[years.length - 1] ?? 2024);
  const requestedYear = Number(params.get("year"));
  const year =
    Number.isInteger(requestedYear) && years.includes(requestedYear)
      ? requestedYear
      : fallbackYear;
  const observationsForYear = useMemo(
    () =>
      levelObservations.filter((observation) => observation.year === year),
    [levelObservations, year],
  );
  const geometryCodes = useMemo(
    () =>
      visibleBoundaries
        ? getMappableBoundaryNiCodes(visibleBoundaries, level)
        : new Set<string>(),
    [level, visibleBoundaries],
  );
  const geometryCoverage = useMemo(
    () =>
      splitMapObservationsByGeometry(observationsForYear, geometryCodes),
    [geometryCodes, observationsForYear],
  );
  const unmappedGeometryCodes = visibleBoundaries
    ? geometryCoverage.unmappedNiCodes
    : [];
  const mappedObservations = geometryCoverage.mapped;
  const values = useMemo(
    () =>
      new Map(
        mappedObservations.map((observation) => [
          observation.niCode,
          observation.amountEURPerCapita,
        ]),
      ),
    [mappedObservations],
  );
  const breaks = useMemo(() => makeBreaks([...values.values()]), [values]);
  const selectedNiCode = params.get("entity") ?? undefined;
  const selectedFeature = visibleBoundaries?.features.find(
    (feature) => feature.properties.niCode === selectedNiCode,
  );
  const selectedValue = selectedNiCode ? values.get(selectedNiCode) : undefined;
  const selectedHistory = selectedNiCode
    ? levelObservations.filter(
        (observation) => observation.niCode === selectedNiCode,
      )
    : [];
  const benchmarkIndicatorId = indicatorByLevel.province[metric];
  const benchmarkObservation =
    level === "municipality" &&
    selectedFeature &&
    selectedValue !== undefined &&
    benchmarkIndicatorId
      ? mapData?.observations.find(
          (observation) =>
            observation.sourceIndicatorId === benchmarkIndicatorId &&
            observation.entityType === "province" &&
            observation.niCode === selectedFeature.properties.parentNiCode &&
            observation.year === year,
        )
      : undefined;
  const currentSource = indicatorId ? mapData?.sources[indicatorId] : undefined;
  const availableCount = values.size;
  const totalCount = visibleBoundaries?.features.length ?? 0;

  const updateLevel = useCallback(
    (nextLevel: BoundaryLevel) => {
      if (nextLevel === level) {
        return;
      }
      updateSearchParams({
        level: nextLevel,
        metric,
        entity: undefined,
        year: String(nextLevel === "municipality" ? 2024 : year),
      });
    },
    [level, metric, year],
  );

  const selectFeature = useCallback(
    (niCode: string) => {
      updateSearchParams({
        level,
        metric,
        year: String(year),
        entity: niCode,
      });
    },
    [level, metric, year],
  );

  const selectMetric = useCallback(
    (nextMetric: MapMetric) => {
      updateSearchParams({
        level,
        metric: nextMetric,
        year: String(year),
      });
    },
    [level, year],
  );

  const selectYear = useCallback(
    (nextYear: number) => {
      updateSearchParams({ level, metric, year: String(nextYear) });
    },
    [level, metric],
  );

  const filteredMunicipalities = useMemo(() => {
    if (
      level !== "municipality" ||
      !visibleBoundaries ||
      search.trim() === ""
    ) {
      return [];
    }
    const query = search.trim().toLocaleLowerCase(locale);
    return visibleBoundaries.features
      .filter((feature) => {
        const name = displayName(feature, locale).toLocaleLowerCase(locale);
        return (
          name.includes(query) || feature.properties.niCode.includes(query)
        );
      })
      .slice(0, 12);
  }, [level, locale, search, visibleBoundaries]);

  const legend = useMemo(
    () =>
      breaks.map((limit, index) => ({
        color: colors[index] ?? colors[colors.length - 1] ?? "#176b61",
        label: `≤ ${formatAmount(limit, locale)}`,
      })),
    [breaks, locale],
  );

  const sourceLabel = t("mapSource");

  return (
    <div className="page-stack map-page">
      <header className="page-heading">
        <p className="eyebrow">{sourceLabel}</p>
        <h1>{t("title")}</h1>
        <p>{t("description")}</p>
      </header>

      <div className="map-disclosure">
        <p>{t("coverage")}</p>
        <p>{t("accountingNote")}</p>
        {level === "municipality" ? <p>{t("historyNote")}</p> : null}
        {unmappedGeometryCodes.length > 0 ? (
          <p>
            {t("unmappedGeometry", {
              count: unmappedGeometryCodes.length,
              codes: unmappedGeometryCodes.join(", "),
            })}
          </p>
        ) : null}
      </div>

      <section className="map-controls" aria-label={t("title")}>
        <div className="control-field">
          <label htmlFor="map-level">{t("level")}</label>
          <select
            id="map-level"
            value={level}
            onChange={(event) => {
              const nextLevel = boundaryLevelSchema.safeParse(
                event.target.value,
              );
              if (nextLevel.success) {
                updateLevel(nextLevel.data);
              }
            }}
          >
            <option value="region">{t("region")}</option>
            <option value="province">{t("province")}</option>
            <option value="municipality">{t("municipality")}</option>
          </select>
        </div>
        <div className="control-field">
          <label htmlFor="map-metric">{t("metric")}</label>
          <select
            id="map-metric"
            value={metric}
            onChange={(event) => {
              const nextMetric = metrics.find(
                (availableMetric) => availableMetric === event.target.value,
              );
              if (nextMetric) {
                selectMetric(nextMetric);
              }
            }}
          >
            {metrics.map((availableMetric) => (
              <option value={availableMetric} key={availableMetric}>
                {t(availableMetric)}
              </option>
            ))}
          </select>
        </div>
        <div className="control-field">
          <label htmlFor="map-year">{t("year")}</label>
          <select
            id="map-year"
            value={year}
            onChange={(event) => selectYear(Number(event.target.value))}
            disabled={years.length === 0}
          >
            {years.map((availableYear) => (
              <option value={availableYear} key={availableYear}>
                {availableYear}
              </option>
            ))}
          </select>
        </div>
        {level === "municipality" ? (
          <div className="control-field map-search-field">
            <label htmlFor="map-search">{t("search")}</label>
            <input
              id="map-search"
              type="search"
              placeholder={t("searchPlaceholder")}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {search.trim() !== "" ? (
              <ul className="map-search-results">
                {filteredMunicipalities.map((feature) => (
                  <li key={feature.properties.niCode}>
                    <button
                      type="button"
                      onClick={() => selectFeature(feature.properties.niCode)}
                    >
                      {displayName(feature, locale)}
                    </button>
                  </li>
                ))}
                {filteredMunicipalities.length === 0 ? (
                  <li>{t("noResults")}</li>
                ) : null}
              </ul>
            ) : null}
          </div>
        ) : null}
      </section>

      {mapDataError ? (
        <p className="map-error" role="alert">
          {t("dataError", { message: mapDataError })}
        </p>
      ) : null}
      {boundaryError ? (
        <p className="map-error" role="alert">
          {t("mapError", { message: boundaryError })}
        </p>
      ) : null}

      <div className="map-workspace">
        <section className="map-visual-panel" aria-label={t("title")}>
          {boundaryLoading || mapDataLoading ? (
            <p className="map-loading" role="status">
              {boundaryLoading ? t("mapLoading") : t("dataLoading")}
            </p>
          ) : boundaries && mapData ? (
            <>
              <LeafletFinanceMap
                level={level}
                boundaries={visibleBoundaries ?? boundaries}
                values={values}
                breaks={breaks}
                selectedNiCode={selectedNiCode}
                ariaLabel={t("mapLabel")}
                locale={locale}
                noDataLabel={t("noData")}
                perCapitaLabel={t("perCapita")}
                onSelectNiCode={selectFeature}
                onZoomLevelChange={updateLevel}
              />
              <p className="map-coverage-count">
                {t("coverageCount", {
                  available: availableCount,
                  total: totalCount,
                })}
              </p>
              <div className="map-legend" aria-label={t("legend")}>
                <strong>{t("legend")}</strong>
                <ul>
                  {legend.map((item, index) => (
                    <li key={`${item.label}-${index}`}>
                      <span
                        className="map-legend-swatch"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      {item.label}
                    </li>
                  ))}
                  <li>
                    <span
                      className="map-legend-swatch map-legend-no-data"
                      aria-hidden="true"
                    />
                    {t("noData")}
                  </li>
                </ul>
              </div>
            </>
          ) : (
            <p className="map-loading" role="status">
              {mapDataError ? t("noEntityData") : t("mapLoading")}
            </p>
          )}
        </section>

        <EntityDetails
          feature={selectedFeature}
          level={level}
          metric={metric}
          year={year}
          value={selectedValue}
          source={currentSource}
          retrievedAt={mapData?.generatedAt}
          benchmark={benchmarkObservation?.amountEURPerCapita}
          history={selectedHistory}
          locale={locale}
          onChangeLevel={updateLevel}
        />
      </div>

      <div className="map-source-notes">
        <p>{t("boundaryAttribution")}</p>
        <p>{t("crosswalkAttribution")}</p>
        <p>{t("basemapAttribution")}</p>
        <a
          href="https://ec.europa.eu/eurostat/web/gisco/geodata"
          target="_blank"
          rel="noreferrer"
        >
          {t("mapSource")} ↗
        </a>
        {" · "}
        <a
          href="https://statbel.fgov.be/en/open-data/administrative-units"
          target="_blank"
          rel="noreferrer"
        >
          {t("crosswalkSource")} ↗
        </a>
        <Link href="/methodologie">{t("methodologyLink")}</Link>
        {currentSource && mapData ? (
          <SourceAttribution
            source={currentSource}
            retrievedAt={mapData.generatedAt}
          />
        ) : null}
      </div>
    </div>
  );
}
