import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeToggle } from "@/components/theme-toggle";

export function SiteHeader() {
  const t = useTranslations("navigation");
  const site = useTranslations("site");

  return (
    <header className="site-header">
      <a className="skip-link" href="#main-content">
        {t("skipToContent")}
      </a>
      <Link className="brand" href="/" aria-label={site("name")}>
        <span className="brand-mark" aria-hidden="true">
          €
        </span>
        <span>{site("name")}</span>
      </Link>
      <nav className="header-nav" aria-label={t("menu")}>
        <Link href="/">{t("overview")}</Link>
        <Link href="/explorateur">{t("explorer")}</Link>
        <Link href="/carte">{t("map")}</Link>
        <Link href="/methodologie">{t("methodology")}</Link>
      </nav>
      <div className="header-tools">
        <ThemeToggle />
        <LocaleSwitcher />
      </div>
    </header>
  );
}
