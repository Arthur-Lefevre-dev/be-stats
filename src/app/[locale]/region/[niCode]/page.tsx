import {
  generateEntityMetadata,
  renderEntityRoute,
} from "../../entity-route";
import { getEntityStaticParams } from "@/data/entity-pages";

export const dynamicParams = false;

export function generateStaticParams() {
  return getEntityStaticParams("region");
}

export function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; niCode: string }>;
}) {
  return generateEntityMetadata("region", params);
}

export default function RegionPage({
  params,
}: {
  params: Promise<{ locale: string; niCode: string }>;
}) {
  return renderEntityRoute("region", params);
}
