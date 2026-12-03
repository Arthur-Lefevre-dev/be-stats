import { DataExplorer } from "@/components/data-explorer";
import { getEntityDirectory } from "@/data/entity-pages";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "explorer" });

  return {
    title: t("title"),
    description: t("description"),
  };
}

export default async function ExplorerPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "explorer" });

  return (
    <Suspense fallback={<p className="notice" role="status">{t("loading")}</p>}>
      <DataExplorer directory={getEntityDirectory()} />
    </Suspense>
  );
}
