import { describe, expect, it } from "vitest";
import { sliceById } from "../src/server/content";
import { slowerTempo, weakestBarLoop } from "../src/server/tutor/drills";
import type { JudgedNote } from "../src/server/tutor/judged";

const phrase = sliceById("ode-rh-2");

function notes(
  statuses: JudgedNote["status"][],
  measures: number[],
): JudgedNote[] {
  return statuses.map((status, index) => ({
    midi: 60,
    name: "Middle C",
    startBeat: index,
    measure: measures[index] ?? 0,
    status,
  }));
}

describe("adaptive drills", () => {
  it("loops the bar with the most missed notes", () => {
    expect(phrase).toBeDefined();
    expect(
      weakestBarLoop(
        phrase!,
        notes(
          ["correct", "correct", "correct", "correct", "late", "wrong", "late"],
          [0, 0, 0, 0, 1, 1, 1],
        ),
      ),
    ).toEqual({ fromBar: 2, toBar: 2 });
  });

  it("maps a ranged attempt back to catalog bars", () => {
    expect(phrase).toBeDefined();
    expect(
      weakestBarLoop(
        phrase!,
        notes(["late", "correct", "correct"], [0, 0, 0]),
        2,
      ),
    ).toEqual({ fromBar: 2, toBar: 2 });
  });

  it("keeps the earlier bar when miss counts tie", () => {
    expect(phrase).toBeDefined();
    expect(
      weakestBarLoop(
        phrase!,
        notes(
          ["late", "correct", "correct", "correct", "late", "correct", "correct"],
          [0, 0, 0, 0, 1, 1, 1],
        ),
      ),
    ).toEqual({ fromBar: 1, toBar: 1 });
  });

  it("returns no bar loop when every note is correct or the notes are empty", () => {
    expect(phrase).toBeDefined();
    expect(
      weakestBarLoop(
        phrase!,
        notes(
          [
            "correct",
            "correct",
            "correct",
            "correct",
            "correct",
            "correct",
            "correct",
          ],
          [0, 0, 0, 0, 1, 1, 1],
        ),
      ),
    ).toBeNull();
    expect(weakestBarLoop(phrase!, [])).toBeNull();
  });

  it("slows the last played tempo by 8 BPM and stops at 32", () => {
    expect(slowerTempo(140)).toBe(132);
    expect(slowerTempo(60)).toBe(52);
    expect(slowerTempo(36)).toBe(32);
    expect(slowerTempo(32)).toBe(32);
  });
});
