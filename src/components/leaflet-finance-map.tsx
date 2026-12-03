"use client";

import * as L from "leaflet";
import type {
  Feature,
  GeoJsonProperties,
  Geometry,
} from "geojson";
import type { PathOptions } from "leaflet";
import {
  GeoJSON,
  MapContainer,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { useCallback, useEffect } from "react";
import type {
  BoundaryLevel,
  MapBoundaryFeatureCollection,
} from "@/data/map-boundaries";

type LeafletFinanceMapProps = {
  level: BoundaryLevel;
  boundaries: MapBoundaryFeatureCollection;
  values: Map<string, number>;
  breaks: number[];
  selectedNiCode?: string;
  ariaLabel: string;
  locale: string;
  noDataLabel: string;
  perCapitaLabel: string;
  onSelectNiCode: (niCode: string) => void;
  onZoomLevelChange: (level: BoundaryLevel) => void;
};

const fillColors = [
  "#edf5f2",
  "#c8e3dc",
  "#8fc7bb",
  "#4d9f90",
  "#176b61",
];

function HatchPattern() {
  const map = useMap();

  useEffect(() => {
    const svg = map.getPanes().overlayPane.querySelector("svg");
    if (!svg || svg.querySelector("#map-no-data-hatch")) {
      return;
    }

    const namespace = "http://www.w3.org/2000/svg";
    const defs = document.createElementNS(namespace, "defs");
    const pattern = document.createElementNS(namespace, "pattern");
    pattern.setAttribute("id", "map-no-data-hatch");
    pattern.setAttribute("patternUnits", "userSpaceOnUse");
    pattern.setAttribute("width", "8");
    pattern.setAttribute("height", "8");
    pattern.setAttribute("patternTransform", "rotate(45)");

    const background = document.createElementNS(namespace, "rect");
    background.setAttribute("width", "8");
    background.setAttribute("height", "8");
    background.setAttribute("fill", "#f3f5f4");

    const stripe = document.createElementNS(namespace, "line");
    stripe.setAttribute("x1", "0");
    stripe.setAttribute("y1", "0");
    stripe.setAttribute("x2", "0");
    stripe.setAttribute("y2", "8");
    stripe.setAttribute("stroke", "#a9b7b2");
    stripe.setAttribute("stroke-width", "2");

    pattern.append(background, stripe);
    defs.append(pattern);
    svg.prepend(defs);
  }, [map]);

  return null;
}

function ZoomLevelTracker({
  onZoomLevelChange,
}: Pick<LeafletFinanceMapProps, "onZoomLevelChange">) {
  const handleZoom = useCallback(
    (map: L.Map) => {
      const zoom = map.getZoom();
      const level: BoundaryLevel =
        zoom >= 9 ? "municipality" : zoom >= 7 ? "province" : "region";
      onZoomLevelChange(level);
    },
    [onZoomLevelChange],
  );

  const map = useMapEvents({
    zoomend: () => handleZoom(map),
  });

  useEffect(() => {
    handleZoom(map);
  }, [handleZoom, map]);

  return null;
}

function getStyle(
  feature: Feature<Geometry, GeoJsonProperties> | undefined,
  values: Map<string, number>,
  breaks: number[],
  selectedNiCode?: string,
): PathOptions {
  const properties = feature?.properties;
  const niCode =
    properties && typeof properties.niCode === "string"
      ? properties.niCode
      : undefined;
  const value = niCode ? values.get(niCode) : undefined;
  const selected = niCode === selectedNiCode;
  const colorIndex =
    value === undefined
      ? -1
      : breaks.findIndex((limit) => value <= limit);

  return {
    color: selected ? "#102a28" : "#ffffff",
    weight: selected ? 2.5 : 1,
    opacity: 1,
    fillColor:
      colorIndex < 0
        ? "url(#map-no-data-hatch)"
        : fillColors[Math.min(colorIndex, fillColors.length - 1)],
    fillOpacity: 1,
  };
}

export default function LeafletFinanceMap({
  level,
  boundaries,
  values,
  breaks,
  selectedNiCode,
  ariaLabel,
  locale,
  noDataLabel,
  perCapitaLabel,
  onSelectNiCode,
  onZoomLevelChange,
}: LeafletFinanceMapProps) {
  const handleEachFeature = useCallback(
    (feature: Feature<Geometry, GeoJsonProperties>, layer: L.Layer) => {
      const niCode =
        feature.properties && typeof feature.properties.niCode === "string"
          ? feature.properties.niCode
          : undefined;
      if (!niCode) {
        return;
      }

      const localizedName =
        feature.properties?.names &&
        typeof feature.properties.names === "object"
          ? Reflect.get(feature.properties.names, locale)
          : undefined;
      const sourceName = feature.properties?.sourceName;
      const name =
        typeof localizedName === "string"
          ? localizedName
          : typeof sourceName === "string"
            ? sourceName
            : niCode;
      const amount = values.get(niCode);
      const amountLabel =
        amount === undefined
          ? noDataLabel
          : `${new Intl.NumberFormat(locale, {
              maximumFractionDigits: 0,
            }).format(amount)} ${perCapitaLabel}`;
      const tooltipContent = document.createElement("span");
      tooltipContent.textContent = `${name}: ${amountLabel}`;
      layer.bindTooltip(tooltipContent, { sticky: true });

      let pathElement: Element | undefined;
      const handleKeyDown = (event: Event) => {
        if (
          event instanceof KeyboardEvent &&
          (event.key === "Enter" || event.key === " ")
        ) {
          event.preventDefault();
          onSelectNiCode(niCode);
        }
      };

      layer.on({
        add: () => {
          if (layer instanceof L.Path) {
            pathElement = layer.getElement() ?? undefined;
            pathElement?.setAttribute("tabindex", "0");
            pathElement?.setAttribute("role", "button");
            pathElement?.setAttribute(
              "aria-label",
              tooltipContent.textContent ?? name,
            );
            pathElement?.addEventListener("keydown", handleKeyDown);
          }
        },
        click: () => onSelectNiCode(niCode),
        mouseover: () => {
          if (layer instanceof L.Path) {
            layer.setStyle({ weight: 2.5, color: "#102a28" });
          }
        },
        mouseout: () => {
          if (layer instanceof L.Path) {
            layer.setStyle(
              getStyle(feature, values, breaks, selectedNiCode),
            );
          }
        },
        remove: () => {
          pathElement?.removeEventListener("keydown", handleKeyDown);
          pathElement = undefined;
        },
      });
    },
    [
      breaks,
      locale,
      noDataLabel,
      onSelectNiCode,
      perCapitaLabel,
      selectedNiCode,
      values,
    ],
  );

  const style = useCallback(
    (feature?: Feature<Geometry, GeoJsonProperties>) =>
      getStyle(feature, values, breaks, selectedNiCode),
    [breaks, selectedNiCode, values],
  );

  const key = `${level}-${boundaries.features.length}`;
  const initialZoom = level === "municipality" ? 9 : level === "province" ? 7 : 6;

  return (
    <div className="finance-map-container" role="region" aria-label={ariaLabel}>
      <MapContainer
        key={key}
        center={[50.5, 4.7]}
        zoom={initialZoom}
        minZoom={6}
        maxZoom={12}
        scrollWheelZoom
        className="finance-leaflet-map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <GeoJSON
          data={boundaries}
          style={style}
          onEachFeature={handleEachFeature}
        />
        <HatchPattern />
        <ZoomLevelTracker onZoomLevelChange={onZoomLevelChange} />
      </MapContainer>
    </div>
  );
}
