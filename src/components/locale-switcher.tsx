"use client";

import { useLocale, useTranslations } from "next-intl";
import { routing } from "@/i18n/routing";

const localeNames: Record<(typeof routing.locales)[number], string> = {
  fr: "FR",
  nl: "NL",
  en: "EN",
  de: "DE",
};

export function LocaleSwitcher() {
  const locale = useLocale();
  const t = useTranslations("navigation");

  function changeLocale(nextLocale: string) {
    if (!routing.locales.some((supportedLocale) => supportedLocale === nextLocale)) {
      return;
    }

    const path = window.location.pathname.replace(
      /^\/(?:fr|nl|en|de)(?=\/|$)/,
      `/${nextLocale}`,
    );
    window.location.assign(`${path}${window.location.search}${window.location.hash}`);
  }

  return (
    <select
      className="locale-select"
      aria-label={t("language")}
      value={locale}
      onChange={(event) => changeLocale(event.target.value)}
    >
      {routing.locales.map((supportedLocale) => (
        <option key={supportedLocale} value={supportedLocale}>
          {localeNames[supportedLocale]}
        </option>
      ))}
    </select>
  );
}
