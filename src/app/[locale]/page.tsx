import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { NationalOverview } from "@/components/national-overview";
import { nationalDashboardData } from "@/data/national-dashboard";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "home" });

  return {
    title: t("title"),
    description: t("description"),
  };
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");

  return (
    <div className="page-stack">
      <section className="hero-panel" aria-labelledby="home-title">
        <p className="eyebrow">{t("eyebrow")}</p>
        <h1 id="home-title">{t("title")}</h1>
        <p className="hero-copy">{t("description")}</p>
      </section>
      <Suspense
        fallback={
          <p className="notice" aria-busy="true">
            {t("loading")}
          </p>
        }
      >
        <NationalOverview data={nationalDashboardData} />
      </Suspense>
    </div>
  );
}
