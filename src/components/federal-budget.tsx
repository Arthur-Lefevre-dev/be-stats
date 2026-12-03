"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import budgetJson from "../../public/data/federal-budget.json";
import { federalBudgetSchema } from "@/data/federal-budget";

const data = federalBudgetSchema.parse(budgetJson);

function updateParam(key: string, value: string) {
  const url = new URL(window.location.href);
  url.searchParams.set(key, value);
  window.history.replaceState(null, "", url);
}

export function FederalBudget({ year }: { year: number }) {
  const t = useTranslations("federalBudget");
  const locale = useLocale();
  const params = useSearchParams();
  const version = params.get("budgetVersion") === "adjusted" ? "adjusted" : "initial";
  const budget = data.budgets.find((item) => item.year === year && item.version === version);
  const sections = budget
    ? [...new Map(budget.programs.map((program) => [
        program.code.slice(0, 2),
        locale === "nl" ? program.sectionNl : program.sectionFr,
      ])).entries()]
    : [];
  const requestedSection = params.get("budgetSection");
  const section = requestedSection && sections.some(([code]) => code === requestedSection)
    ? requestedSection
    : sections[0]?.[0];
  const programs = budget?.programs.filter((program) => program.code.startsWith(`${section}.`)) ?? [];
  const formatMoney = (value: number) => new Intl.NumberFormat(locale, {
    style: "currency", currency: "EUR", maximumFractionDigits: 0,
  }).format(value);
  const formatDate = (value: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(value));

  return (
    <section className="chart-panel federal-budget" aria-labelledby="federal-budget-title">
      <p className="eyebrow">{year}</p>
      <h2 id="federal-budget-title">{t("title")}</h2>
      <p className="muted-copy">{t("scope")}</p>
      <p className="muted-copy">{t("coverage")}</p>
      <div className="federal-budget-controls">
        <div className="control-field">
          <label htmlFor="federal-budget-version">{t("version")}</label>
          <select id="federal-budget-version" value={version} onChange={(event) => updateParam("budgetVersion", event.target.value)}>
            <option value="initial">{t("initial")}</option>
            <option value="adjusted">{t("adjusted")}</option>
          </select>
        </div>
        {budget ? (
          <div className="control-field">
            <label htmlFor="federal-budget-section">{t("section")}</label>
            <select id="federal-budget-section" value={section} onChange={(event) => updateParam("budgetSection", event.target.value)}>
              {sections.map(([code, label]) => <option key={code} value={code}>{code} — {label}</option>)}
            </select>
          </div>
        ) : null}
      </div>
      {budget ? (
        <>
          <p className="muted-copy">{t("method")}</p>
          <p className="muted-copy">{t("labels")}</p>
          <div className="data-table-scroll">
            <table>
              <caption>{t("tableCaption")}</caption>
              <thead><tr><th scope="col">{t("program")}</th><th scope="col">{t("commitment")}</th><th scope="col">{t("liquidation")}</th></tr></thead>
              <tbody>
                {programs.map((program) => (
                  <tr key={program.code}>
                    <th scope="row">{program.code} — {(locale === "nl" ? program.programNl : program.programFr) || t("missingLabel")}</th>
                    <td>{formatMoney(program.commitmentEUR)}</td>
                    <td>{formatMoney(program.liquidationEUR)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="source-attribution">
            <a href={budget.sourceUrl} target="_blank" rel="noreferrer">{t("source")} ↗</a>
            <span>{t("updated")}: {budget.sourceUpdatedAt ? formatDate(budget.sourceUpdatedAt) : t("unknown")}</span>
            <span>{t("retrieved")}: {formatDate(data.generatedAt)}</span>
          </div>
        </>
      ) : <p className="notice" role="status">{t("unavailable")}</p>}
    </section>
  );
}
