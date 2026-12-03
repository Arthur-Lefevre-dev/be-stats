"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

const sections = [
  { title: "nationalTitle", body: "nationalBody" },
  { title: "inflationTitle", body: "inflationBody" },
  { title: "governmentTitle", body: "governmentBody" },
  { title: "localTitle", body: "localBody" },
  { title: "entityTitle", body: "entityBody" },
  { title: "geographyTitle", body: "geographyBody" },
  { title: "timeTitle", body: "timeBody" },
  { title: "missingTitle", body: "missingBody" },
  { title: "licenceTitle", body: "licenceBody" },
] as const;

const sources = [
  {
    label: "eurostatSource",
    href: "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/gov_10a_main?geo=BE&freq=A&unit=MIO_EUR&na_item=TE&sector=S13&sinceTimePeriod=1995",
  },
  {
    label: "inflationSource",
    href: "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_aind?geo=BE&freq=A&unit=INX_A_AVG&coicop=CP00&sinceTimePeriod=1995&lang=FR",
  },
  {
    label: "governmentSource",
    href: "https://www.crisp.be/fr/content/12-gouvernements-nationaux-et-federaux-depuis-1944",
  },
  {
    label: "walstatSource",
    href: "https://walstat.iweps.be/walstat.php?action=open-data",
  },
  {
    label: "statbelSource",
    href: "https://statbel.fgov.be/en/open-data/administrative-units",
  },
  {
    label: "giscoSource",
    href: "https://ec.europa.eu/eurostat/web/gisco/geodata",
  },
  {
    label: "openStreetMapSource",
    href: "https://www.openstreetmap.org/copyright",
  },
] as const;

export function MethodologyPage() {
  const pages = useTranslations("pages");
  const t = useTranslations("methodology");
  const budget = useTranslations("federalBudget");

  return (
    <div className="page-stack methodology-page">
      <header className="page-heading">
        <p className="eyebrow">{t("eyebrow")}</p>
        <h1>{pages("methodologyTitle")}</h1>
        <p>{pages("methodologyDescription")}</p>
      </header>

      <div className="methodology-grid">
        {sections.map(({ title, body }) => (
          <article className="methodology-card" key={title}>
            <h2>{t(title)}</h2>
            <p>{t(body)}</p>
          </article>
        ))}
        <article className="methodology-card">
          <h2>{budget("title")}</h2>
          <p>{budget("scope")} {budget("method")} {budget("coverage")} {budget("labels")}</p>
        </article>
      </div>

      <section className="methodology-sources">
        <h2>{t("sourcesTitle")}</h2>
        <ul>
          <li>
            <a href="https://bosa.belgium.be/fr/themes/budget-et-comptabilite/budget-federal/chiffres-et-analyse/budget-initial" target="_blank" rel="noreferrer">
              {budget("source")} ↗
            </a>
          </li>
          {sources.map(({ label, href }) => (
            <li key={label}>
              <a href={href} target="_blank" rel="noreferrer">
                {t(label)} ↗
              </a>
            </li>
          ))}
        </ul>
      </section>

      <p className="methodology-links">
        <Link href="/carte">{t("mapLink")}</Link>
        <Link href="/explorateur">{t("explorerLink")}</Link>
        <Link href="/">{t("nationalLink")}</Link>
      </p>
    </div>
  );
}
