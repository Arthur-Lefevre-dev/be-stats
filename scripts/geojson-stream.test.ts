import { describe, expect, it } from "vitest";
import { readGeoJsonFeatures } from "./geojson-stream";

describe("readGeoJsonFeatures", () => {
  it("parses features split across chunks and ignores braces in strings", async () => {
    const payload = JSON.stringify({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { name: 'A } "quoted" \\ slash' },
          geometry: null,
        },
        {
          type: "Feature",
          properties: { name: "B" },
          geometry: null,
        },
      ],
    });
    const chunks = [
      payload.slice(0, 20),
      payload.slice(20, 65),
      payload.slice(65),
    ];
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        const encoder = new TextEncoder();
        for (const chunk of chunks) {
          controller.enqueue(encoder.encode(chunk));
        }
        controller.close();
      },
    });
    const features: unknown[] = [];

    for await (const feature of readGeoJsonFeatures(body)) {
      features.push(feature);
    }

    expect(features).toEqual([
      {
        type: "Feature",
        properties: { name: 'A } "quoted" \\ slash' },
        geometry: null,
      },
      {
        type: "Feature",
        properties: { name: "B" },
        geometry: null,
      },
    ]);
  });

  it("rejects malformed GeoJSON without a feature array", async () => {
    const body = new Response('{"type":"FeatureCollection"}').body;
    if (!body) {
      throw new Error("Response body unexpectedly missing.");
    }

    await expect(readGeoJsonFeatures(body).next()).rejects.toThrow(
      "GeoJSON response has no features array.",
    );
  });
});
