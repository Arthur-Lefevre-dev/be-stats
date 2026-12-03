"use client";

import { useTranslations } from "next-intl";
import { governmentsForYear, governmentSources } from "@/data/federal-governments";

type Party = ReturnType<typeof governmentsForYear>[number]["parties"][number];

const partyColors: Record<Party, string> = {
  CVP: "#e87819",
  PS: "#d62828",
  SP: "#d62828",
  PSC: "#e87819",
  VLD: "#1671c5",
  "PRL-FDF-MCC": "#1671c5",
  Ecolo: "#36a346",
  Agalev: "#36a346",
  MR: "#1671c5",
  "SP.A-Spirit": "#d62828",
  "CD&V": "#e87819",
  "Open VLD": "#1671c5",
  CDH: "#e87819",
  "SP.A": "#d62828",
  "N-VA": "#e8c52a",
  Groen: "#36a346",
  "Les Engagés": "#00a69c",
  Vooruit: "#d62828",
};

export function FederalGovernments({ year }: { year: number }) {
  const t = useTranslations("overview");
  const governments = governmentsForYear(year);
  return (
    <section className="chart-panel government-panel" aria-labelledby="government-title">
      <p className="eyebrow">{year}</p>
      <h2 id="government-title">{t("governmentTitle")}</h2>
      <p className="muted-copy">{t("governmentScope")}</p>
      {governments.length ? (
        <ul className="government-list">
          {governments.map((government) => (
            <li key={government.name}>
              <strong>{government.name}</strong>
              {"coalition" in government ? <span>{t("governmentCoalition")}: {t(government.coalition)}</span> : null}
              <span className="government-parties">
                {t("governmentParties")}:{" "}
                {government.parties.map((party) => (
                  <span className="government-party" key={party}>
                    <span
                      className="government-party-color"
                      style={{ backgroundColor: partyColors[party] }}
                      aria-hidden="true"
                    />
                    {party}{" "}
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      ) : <p className="notice">{t("governmentUnavailable")}</p>}
      <p className="muted-copy">{t("governmentCaution")}</p>
      <div className="source-attribution">
        <span>{t("source")}:</span>
        {governmentSources.map((source) => (
          <a key={source.name} href={source.url} target="_blank" rel="noreferrer">{source.name} ↗</a>
        ))}
        <span>{t("governmentChecked")}</span>
      </div>
    </section>
  );
}
