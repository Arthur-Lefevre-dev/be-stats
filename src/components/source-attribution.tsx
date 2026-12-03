"use client";

import { useLocale, useTranslations } from "next-intl";
import type { NationalDashboardSource } from "@/data/national-dashboard";

type SourceAttributionProps = {
  source: NationalDashboardSource;
  retrievedAt: string;
};

function formatDate(value: string, locale: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid source date "${value}".`);
  }

  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date);
}

export function SourceAttribution({
  source,
  retrievedAt,
}: SourceAttributionProps) {
  const locale = useLocale();
  const t = useTranslations("overview");

  return (
    <div className="source-attribution">
      <a href={source.sourceUrl} target="_blank" rel="noreferrer">
        {t("source")}: {source.publisher} ↗
      </a>
      <span>
        {t("sourceUpdated")}: {formatDate(source.sourceUpdatedAt, locale)}
      </span>
      <span>
        {t("dataRetrieved")}: {formatDate(retrievedAt, locale)}
      </span>
    </div>
  );
}
