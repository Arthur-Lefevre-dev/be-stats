import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EntityPage } from "@/components/entity-page";
import {
  getEntityFeature,
  getEntityFinancePageData,
  type EntityPageType,
} from "@/data/entity-pages";

type EntityRouteParams = Promise<{ locale: string; niCode: string }>;

function getName(
  type: EntityPageType,
  niCode: string,
  locale: string,
) {
  const feature = getEntityFeature(type, niCode);
  if (!feature) {
    return undefined;
  }
  return (
    feature.properties.names[locale as keyof typeof feature.properties.names] ??
    feature.properties.names.fr ??
    feature.properties.sourceName ??
    niCode
  );
}

export async function generateEntityMetadata(
  type: EntityPageType,
  params: EntityRouteParams,
): Promise<Metadata> {
  const { locale, niCode } = await params;
  const name = getName(type, niCode, locale);
  if (!name) {
    return {};
  }
  const t = await getTranslations({ locale, namespace: "entity" });
  const title = `${name} — ${t(type)}`;
  const description = t("metadataDescription", { entity: name });

  return {
    title,
    description,
    openGraph: {
      title,
      description,
    },
    twitter: {
      card: "summary",
      title,
      description,
    },
  };
}

export async function renderEntityRoute(
  type: EntityPageType,
  params: EntityRouteParams,
) {
  const { locale, niCode } = await params;
  setRequestLocale(locale);
  const data = getEntityFinancePageData(type, niCode);
  if (!data) {
    notFound();
  }
  const t = await getTranslations({ locale, namespace: "entity" });

  return (
    <Suspense
      fallback={
        <p className="notice" role="status">
          {t("loading")}
        </p>
      }
    >
      <EntityPage data={data} />
    </Suspense>
  );
}
