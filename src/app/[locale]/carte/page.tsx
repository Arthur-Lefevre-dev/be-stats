import type { Metadata } from "next";
import { MapExplorer } from "@/components/map-explorer";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "map" });

  return {
    title: t("title"),
    description: t("description"),
  };
}

export default async function MapPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "map" });

  return (
    <Suspense fallback={<p role="status">{t("mapLoading")}</p>}>
      <MapExplorer />
    </Suspense>
  );
}
