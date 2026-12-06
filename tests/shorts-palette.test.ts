import { describe, expect, it } from "vitest";
import { brandSchema, DEFAULT_PALETTE, PALETTES, paletteColours } from "../src/app/shorts/shortData";

describe("shorts pop-look palettes", () => {
  it("uses the default palette (ember) when a brand names none", () => {
    expect(DEFAULT_PALETTE).toBe("ember");
    expect(paletteColours(brandSchema.parse({}))).toEqual(PALETTES.ember);
  });

  it("lets single brand colours override the palette", () => {
    const c = paletteColours(brandSchema.parse({ palette: "ember", accent: "#123456" }));
    expect(c).toEqual({ ...PALETTES.ember, accent: "#123456" });
  });

  it("rejects an unknown palette name", () => {
    expect(() => brandSchema.parse({ palette: "neon" })).toThrow();
  });
});
