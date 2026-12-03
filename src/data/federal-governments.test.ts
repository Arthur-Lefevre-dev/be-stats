import { describe, expect, it } from "vitest";
import { governmentsForYear } from "./federal-governments";

describe("federal governments", () => {
  it("includes outgoing caretaker governments and incoming governments in transition years", () => {
    expect(governmentsForYear(2025).map((government) => government.name)).toEqual(["De Croo", "De Wever"]);
    expect(governmentsForYear(2020).map((government) => government.name)).toEqual(["Wilmès I", "Wilmès II", "De Croo"]);
  });

  it("does not claim coverage for years beyond the checked reference", () => {
    expect(governmentsForYear(2027)).toEqual([]);
  });
});
