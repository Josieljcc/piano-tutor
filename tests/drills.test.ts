import { describe, expect, it } from "vitest";
import { slowerTempo, weakestBarLoop } from "../src/server/tutor/drills";

describe("adaptive drills", () => {
  it("loops the bar with the most missed notes", () => {
    expect(
      weakestBarLoop(
        [{ measure: 0 }, { measure: 0 }, { measure: 1 }, { measure: 1 }],
        ["correct", "correct", "late", "wrong"],
        1,
      ),
    ).toEqual({ fromBar: 2, toBar: 2 });
  });

  it("maps a ranged attempt back to catalog bars", () => {
    expect(
      weakestBarLoop(
        [{ measure: 0 }, { measure: 0 }],
        ["late", "correct"],
        4,
      ),
    ).toEqual({ fromBar: 4, toBar: 4 });
  });

  it("returns no bar loop when every note is correct", () => {
    expect(
      weakestBarLoop([{ measure: 0 }, { measure: 1 }], ["correct", "correct"], 1),
    ).toBeNull();
  });

  it("slows the last played tempo by 8 BPM and stops at 32", () => {
    expect(slowerTempo(140)).toBe(132);
    expect(slowerTempo(60)).toBe(52);
    expect(slowerTempo(36)).toBe(32);
    expect(slowerTempo(32)).toBe(32);
  });
});
