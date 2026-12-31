import { describe, expect, it } from "vitest";
import { sliceById } from "../src/server/content";
import { slowerTempo, weakestBarLoop } from "../src/server/tutor/drills";

const phrase = sliceById("ode-rh-2");

describe("adaptive drills", () => {
  it("loops the bar with the most missed notes", () => {
    expect(phrase).toBeDefined();
    expect(
      weakestBarLoop(phrase!, {
        results: [
          "correct",
          "correct",
          "correct",
          "correct",
          "late",
          "wrong",
          "late",
        ],
      }),
    ).toEqual({ fromBar: 2, toBar: 2 });
  });

  it("maps a ranged attempt back to catalog bars", () => {
    expect(phrase).toBeDefined();
    expect(
      weakestBarLoop(phrase!, {
        results: ["late", "correct", "correct"],
        fromBar: 2,
        toBar: 2,
      }),
    ).toEqual({ fromBar: 2, toBar: 2 });
  });

  it("keeps the earlier bar when miss counts tie", () => {
    expect(phrase).toBeDefined();
    expect(
      weakestBarLoop(phrase!, {
        results: [
          "late",
          "correct",
          "correct",
          "correct",
          "late",
          "correct",
          "correct",
        ],
      }),
    ).toEqual({ fromBar: 1, toBar: 1 });
  });

  it("returns no bar loop when every note is correct or the range is invalid", () => {
    expect(phrase).toBeDefined();
    expect(
      weakestBarLoop(phrase!, {
        results: [
          "correct",
          "correct",
          "correct",
          "correct",
          "correct",
          "correct",
          "correct",
        ],
      }),
    ).toBeNull();
    expect(
      weakestBarLoop(phrase!, {
        results: ["late"],
        fromBar: 9,
        toBar: 9,
      }),
    ).toBeNull();
  });

  it("slows the last played tempo by 8 BPM and stops at 32", () => {
    expect(slowerTempo(140)).toBe(132);
    expect(slowerTempo(60)).toBe(52);
    expect(slowerTempo(36)).toBe(32);
    expect(slowerTempo(32)).toBe(32);
  });
});
