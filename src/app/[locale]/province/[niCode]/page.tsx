import {
  generateEntityMetadata,
  renderEntityRoute,
} from "../../entity-route";
import { getEntityStaticParams } from "@/data/entity-pages";

export const dynamicParams = false;

export function generateStaticParams() {
  return getEntityStaticParams("province");
}

export function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; niCode: string }>;
}) {
  return generateEntityMetadata("province", params);
}

export default function ProvincePage({
  params,
}: {
  params: Promise<{ locale: string; niCode: string }>;
}) {
  return renderEntityRoute("province", params);
}
