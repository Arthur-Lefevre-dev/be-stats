import { XMLParser } from "fast-xml-parser";

const parser = new XMLParser({
  attributeNamePrefix: "@_",
  ignoreAttributes: false,
  parseAttributeValue: false,
});

type XmlValue =
  | string
  | number
  | null
  | undefined
  | XmlValue[]
  | { [key: string]: XmlValue };

export interface WalstatIndicatorMetadata {
  id: string;
  title: string;
  modified: string;
  unit: string;
  datasetLicense: string | undefined;
}

function text(value: XmlValue): string | undefined {
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }

  if (Array.isArray(value)) {
    return text(value[0]);
  }

  if (value && typeof value === "object") {
    return text(value["#text"]);
  }

  return undefined;
}

function asObject(value: XmlValue): Record<string, XmlValue> | undefined {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value;
  }

  return undefined;
}

export function parseWalstatCatalog(
  xml: string,
  indicatorId: string,
): WalstatIndicatorMetadata {
  const parsed = asObject(parser.parse(xml));
  const root = parsed ? asObject(parsed["rdf:RDF"]) : undefined;
  const rawDatasets = root?.["dcat:Dataset"];
  const datasets = Array.isArray(rawDatasets)
    ? rawDatasets
    : rawDatasets === undefined
      ? []
      : [rawDatasets];

  const dataset = datasets
    .map(asObject)
    .find((candidate) => text(candidate?.["dct:identifier"]) === indicatorId);

  if (!dataset) {
    throw new Error(`WalStat catalogue has no indicator ${indicatorId}.`);
  }

  const title = text(dataset["dct:title"]);
  const modified = text(dataset["dct:modified"]);
  const measure = asObject(dataset["stat:statMeasure"]);
  const preferredLabel = asObject(measure?.["skos:prefLabel"]);
  const label = text(preferredLabel?.["rdfs:label"]);
  const license = text(dataset["dct:license"]);

  if (!title || !modified || !label) {
    throw new Error(
      `WalStat indicator ${indicatorId} is missing title, modified date, or unit metadata.`,
    );
  }

  return {
    id: indicatorId,
    title,
    modified,
    unit: label,
    datasetLicense: license,
  };
}
