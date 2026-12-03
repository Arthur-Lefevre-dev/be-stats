import { describe, expect, it } from "vitest";
import { serializeCsvExport, serializeJsonExport } from "./exports";

describe("data exports", () => {
  it("quotes CSV values and escapes embedded quotes", () => {
    expect(
      serializeCsvExport([
        { entity: "Beauvechain, Brabant wallon", amount: 1252.5 },
        { entity: 'Bastogne "nouveau"', amount: null },
      ]),
    ).toBe(
      '"entity","amount"\r\n"Beauvechain, Brabant wallon","1252.5"\r\n"Bastogne ""nouveau""",""',
    );
  });

  it("preserves numeric values in JSON exports", () => {
    expect(
      JSON.parse(serializeJsonExport([{ year: 2024, amount: 1252.5 }])),
    ).toEqual([{ year: 2024, amount: 1252.5 }]);
  });
});
