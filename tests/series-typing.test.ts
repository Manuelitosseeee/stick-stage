import { describe, expect, it } from "vitest";
import { DELETE_MS, TYPE_MS, typedAt } from "../src/formats/series/typing";

describe("series insert typing", () => {
  const steps = [
    { atMs: 1000, text: "1. Pri" },
    { atMs: 3000, text: "1. " },
    { atMs: 4000, text: "1. Reed" },
  ];
  it("holds the start text until the first step", () => expect(typedAt("", steps, 500)).toEqual({ text: "", busy: false }));
  it("types a character at a time", () => expect(typedAt("", steps, 1000 + 2 * TYPE_MS + 1).text).toBe("1."));
  it("finishes a step and rests", () => expect(typedAt("", steps, 2900)).toEqual({ text: "1. Pri", busy: false }));
  it("backspaces to the shared start, then types the new text", () => {
    expect(typedAt("", steps, 3000 + DELETE_MS + 1).text).toBe("1. Pr");
    expect(typedAt("", steps, 3500).text).toBe("1. ");
    expect(typedAt("", steps, 9000)).toEqual({ text: "1. Reed", busy: false });
  });
});
