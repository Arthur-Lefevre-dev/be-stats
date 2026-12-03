"use client";

import { ChevronLeft } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { revenueChildren, revenueDataSchema } from "@/data/revenue";
import revenueJson from "../../public/data/revenue.json";
import { SourceAttribution } from "./source-attribution";

const data = revenueDataSchema.parse(revenueJson);
const metadataUrl = "https://ec.europa.eu/eurostat/cache/metadata/en/gov_10a_main_esms.htm";

export function NationalRevenueBreakdown({ year, comparisonYear }: { year: number; comparisonYear?: number }) {
  const locale = useLocale();
  const t = useTranslations("revenueBreakdown");
  const descriptions = useTranslations("revenueDescriptions");
  const dutchLabels = useTranslations("revenueLabelsNl");
  const overview = useTranslations("overview");
  const format = useFormatter();
  const params = useSearchParams();
  const requested = params.get("revenueCategory");
  const selected = requested && Object.hasOwn(revenueChildren, requested) ? requested : "TR";
  const getLabel = (code: string) => {
    const labels = data.labels[code];
    if (!labels) throw new Error(`Missing Eurostat revenue label ${code}`);
    if (locale === "nl" && dutchLabels.has(code)) return dutchLabels(code);
    if (locale === "en" || locale === "de") return labels[locale];
    return labels.fr;
  };
  const select = (code: string) => {
    const search = new URLSearchParams(window.location.search);
    if (code === "TR") search.delete("revenueCategory");
    else search.set("revenueCategory", code);
    const query = search.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
  };
  const parent = Object.entries(revenueChildren).find(([, children]) => children.includes(selected))?.[0] ?? "TR";
  const rows = revenueChildren[selected].map((code) => {
    const observation = data.observations.find((item) => item.category === code && item.year === year);
    const comparison = data.observations.find((item) => item.category === code && item.year === comparisonYear);
    return { code, observation, label: getLabel(code), comparison };
  }).sort((a, b) => (b.observation?.amountEUR ?? -Infinity) - (a.observation?.amountEUR ?? -Infinity));
  const maximum = Math.max(0, ...rows.map((row) => Math.abs(row.observation?.amountEUR ?? 0)));
  const compact = (value: number) => new Intl.NumberFormat(locale, {
    style: "currency", currency: "EUR", notation: "compact", maximumFractionDigits: 1,
  }).format(value);
  const explanation = (code: string) => descriptions.has(code)
    ? descriptions(code)
    : t("explanation", { code, label: getLabel(code) });
  const sourceLink = <a href={metadataUrl} target="_blank" rel="noreferrer">{t("definitionSource")} ↗</a>;

  return (
    <section className="chart-panel" aria-labelledby="revenue-breakdown-title">
      <div className="chart-heading cofog-heading">
        <div>
          <p className="eyebrow">{year}</p>
          <h2 id="revenue-breakdown-title">{t("title")}</h2>
          <p className="muted-copy">{t("hint")}</p>
        </div>
        {selected !== "TR" ? (
          <Button type="button" variant="outline" className="back-button" onClick={() => select(parent)}>
            <ChevronLeft aria-hidden="true" />{t("back")}
          </Button>
        ) : null}
      </div>
      <p className="treemap-breadcrumb" aria-live="polite">
        {t("all")}{selected !== "TR" ? <><span aria-hidden="true">/</span> {getLabel(selected)}</> : null}
      </p>
      {selected !== "TR" ? (
        <div className="cofog-explanation">
          <strong>{getLabel(selected)}</strong><p>{explanation(selected)}</p>{sourceLink}
        </div>
      ) : null}
      {rows.some((row) => row.observation) ? (
        <ol className="cofog-bars">
          {rows.map((row) => (
            <li key={row.code}>
              {revenueChildren[row.code] ? (
                <button className="cofog-row" type="button" onClick={() => select(row.code)}>
                  <span className="cofog-row-heading">
                    <span>{row.label} <span aria-hidden="true">›</span></span><strong>{row.observation ? compact(row.observation.amountEUR) : t("missing")}</strong>
                  </span>
                  <span className="cofog-track" aria-hidden="true"><span style={{ width: `${maximum && row.observation ? Math.abs(row.observation.amountEUR) / maximum * 100 : 0}%` }} /></span>
                </button>
              ) : (
                <details className="cofog-detail">
                  <summary className="cofog-row">
                    <span className="cofog-row-heading">
                      <span>{row.label} <span className="cofog-info-icon" aria-hidden="true">ⓘ</span></span><strong>{row.observation ? compact(row.observation.amountEUR) : t("missing")}</strong>
                    </span>
                    <span className="cofog-track" aria-hidden="true"><span style={{ width: `${maximum && row.observation ? Math.abs(row.observation.amountEUR) / maximum * 100 : 0}%` }} /></span>
                  </summary>
                  <div className="cofog-explanation"><p>{explanation(row.code)}</p>{sourceLink}</div>
                </details>
              )}
            </li>
          ))}
        </ol>
      ) : <p className="notice" role="status">{t("unavailable")}</p>}
      <p className="method-note">{t("method")}</p>
      <SourceAttribution source={data.source} retrievedAt={data.generatedAt} />
      <details className="chart-data-table">
        <summary>{overview("chartTable")}</summary>
        <div className="data-table-scroll">
          <table>
            <caption>{`${selected === "TR" ? t("all") : getLabel(selected)} — ${year}${comparisonYear === undefined ? "" : ` / ${comparisonYear}`}`}</caption>
            <thead><tr><th scope="col">{t("category")}</th><th scope="col">{year}</th>{comparisonYear !== undefined ? <th scope="col">{comparisonYear}</th> : null}<th scope="col">{overview("provisional")}</th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.code}>
              <th scope="row">{row.label}</th>
              <td>{row.observation ? format.number(row.observation.amountEUR, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }) : overview("dataUnavailable")}</td>
              {comparisonYear !== undefined ? <td>{row.comparison ? format.number(row.comparison.amountEUR, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }) : overview("dataUnavailable")}</td> : null}
              <td>{row.observation?.statusCode === "p" ? overview("provisional") : "—"}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
