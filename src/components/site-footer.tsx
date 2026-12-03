import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export function SiteFooter() {
  const t = useTranslations("footer");
  const site = useTranslations("site");

  return (
    <footer className="site-footer">
      <span>{site("name")}</span>
      <Link className="footer-link" href="/methodologie">
        {t("methodology")}
      </Link>
    </footer>
  );
}
