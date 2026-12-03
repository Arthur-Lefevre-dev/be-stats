import {
  generateEntityMetadata,
  renderEntityRoute,
} from "../../entity-route";
import { getEntityStaticParams } from "@/data/entity-pages";

export const dynamicParams = false;

export function generateStaticParams() {
  return getEntityStaticParams("commune");
}

export function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; niCode: string }>;
}) {
  return generateEntityMetadata("commune", params);
}

export default function CommunePage({
  params,
}: {
  params: Promise<{ locale: string; niCode: string }>;
}) {
  return renderEntityRoute("commune", params);
}
