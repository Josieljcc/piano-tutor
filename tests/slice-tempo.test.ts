import { describe, expect, it } from "vitest";
import {
  clampSliceTempo,
  parseSliceTempos,
  preferredSliceTempo,
  serializeSliceTempos,
} from "../src/lib/sliceTempo";

describe("slice tempo memory", () => {
  it("clamps tempo to the published 32-140 range", () => {
    expect(clampSliceTempo(20)).toBe(32);
    expect(clampSliceTempo(200)).toBe(140);
    expect(clampSliceTempo(52.4)).toBe(52);
  });

  it("prefers a query tempo, then the remembered slice tempo, then the default", () => {
    expect(
      preferredSliceTempo({
        queryTempo: 48,
        remembered: 56,
        fallback: 60,
      }),
    ).toBe(48);
    expect(
      preferredSliceTempo({
        remembered: 56,
        fallback: 60,
      }),
    ).toBe(56);
    expect(preferredSliceTempo({ fallback: 52 })).toBe(52);
  });

  it("ignores an unreadable remembered tempo", () => {
    expect(
      preferredSliceTempo({
        remembered: Number.NaN,
        fallback: 60,
      }),
    ).toBe(60);
    expect(parseSliceTempos("{")).toEqual({});
    expect(parseSliceTempos(null)).toEqual({});
  });

  it("round-trips remembered tempos by slice id", () => {
    const raw = serializeSliceTempos({ "ode-rh-1": 56, "ode-ht-1": 44 });
    expect(parseSliceTempos(raw)).toEqual({ "ode-rh-1": 56, "ode-ht-1": 44 });
  });
});
