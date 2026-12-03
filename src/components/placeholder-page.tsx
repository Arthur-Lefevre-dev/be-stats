import { useTranslations } from "next-intl";

type PlaceholderPageProps = {
  titleKey: "explorerTitle" | "mapTitle" | "methodologyTitle";
  descriptionKey: "explorerDescription" | "mapDescription" | "methodologyDescription";
};

export function PlaceholderPage({
  titleKey,
  descriptionKey,
}: PlaceholderPageProps) {
  const t = useTranslations("pages");

  return (
    <section className="placeholder-page">
      <p className="eyebrow">{t("inProgress")}</p>
      <h1>{t(titleKey)}</h1>
      <p>{t(descriptionKey)}</p>
      <p className="notice" role="status">
        {t("pending")}
      </p>
    </section>
  );
}
