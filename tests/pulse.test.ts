import { describe, expect, it } from "vitest";
import {
  beatFromElapsed,
  beatMs,
  countInNumber,
  midiAtMs,
} from "../src/lib/pulse";

describe("pulse clock", () => {
  it("turns tempo into a beat length", () => {
    expect(beatMs(60)).toBe(1000);
    expect(beatMs(52)).toBeCloseTo(1153.846, 3);
  });

  it("maps elapsed time onto beats", () => {
    expect(beatFromElapsed(0, 60)).toBe(0);
    expect(beatFromElapsed(500, 60)).toBe(0.5);
  });

  it("shows 4 3 2 1 during count-in and nothing after beat 0", () => {
    expect(countInNumber(-4)).toBe(4);
    expect(countInNumber(-3.2)).toBe(4);
    expect(countInNumber(-3)).toBe(3);
    expect(countInNumber(-0.1)).toBe(1);
    expect(countInNumber(0)).toBeNull();
  });

  it("measures MIDI attacks from beat zero on the audio clock", () => {
    expect(midiAtMs(1.5, 1.0)).toBe(500);
  });
});
