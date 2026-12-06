import { describe, expect, it } from "vitest";
import { bridgeSpans, duckAmount } from "../src/engine/director/cinema";

describe("score ducking for drama beds", () => {
  it("bridges pauses shorter than the bridge, keeps longer ones", () => {
    expect(bridgeSpans([[0, 30], [42, 80], [140, 160]], 20)).toEqual([[0, 80], [140, 160]]);
  });
  it("stays fully ducked in a bridged pause, ramps after a long one", () => {
    const spans = bridgeSpans([[0, 30], [42, 80]], 20);
    expect(duckAmount(spans, 36, 12, 30)).toBe(1);
    expect(duckAmount(spans, 95, 12, 30)).toBeCloseTo(0.5, 5);
  });
  it("leaves the input untouched", () => {
    const spans: [number, number][] = [[50, 60], [0, 10]];
    bridgeSpans(spans, 100);
    expect(spans).toEqual([[50, 60], [0, 10]]);
  });
});
