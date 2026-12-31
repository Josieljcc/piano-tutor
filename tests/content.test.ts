import { describe, expect, it } from "vitest";
import { LESSONS, SLICES, odeScore, sliceById } from "../src/server/content";
import { judgeSlice } from "../src/server/judge/judge";
import { lessonOpen, sliceOpen } from "../src/server/unlock";

describe("content", () => {
  it("keeps the five reading lessons and eight-bar Ode", () => {
    expect(LESSONS).toHaveLength(5);
    expect(odeScore().filter((note) => note.hand === "rh").map((note) => note.midi)).toEqual([
      64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62, 64, 64, 65, 67,
      67, 65, 64, 62, 60, 60, 62, 64, 62, 60, 60,
    ]);
    expect(odeScore().filter((note) => note.hand === "lh").map((note) => note.midi)).toEqual([
      48, 55, 48, 55, 48, 55, 48, 48,
    ]);
    expect(SLICES.map((slice) => slice.id)).toContain("ode-full");
  });

  it("rebases every slice to local beat 0", () => {
    for (const slice of SLICES) {
      expect(Math.min(...slice.notes.map((note) => note.startBeat))).toBe(0);
    }
    const phrase = sliceById("ode-rh-2");
    expect(phrase).toBeDefined();
    const events = phrase!.notes.map((note) => ({
      midi: note.midi,
      atMs: note.startBeat * 1000,
    }));
    expect(
      judgeSlice(
        phrase!.notes.map((note) => ({ midi: note.midi, startBeat: note.startBeat })),
        events,
        60,
      ).every((status) => status === "correct"),
    ).toBe(true);
  });
});

describe("unlock", () => {
  it("opens the first lesson and locks the rest", () => {
    expect(lessonOpen(LESSONS[0], {})).toBe(true);
    expect(lessonOpen(LESSONS[1], {})).toBe(false);
    expect(lessonOpen(LESSONS[1], { "middle-c": true })).toBe(true);
  });

  it("opens right-hand phrase 1 after the treble lesson", () => {
    const slice = SLICES.find((item) => item.id === "ode-rh-1");
    expect(slice).toBeDefined();
    expect(sliceOpen(slice!, {}, {})).toBe(false);
    expect(sliceOpen(slice!, { "treble-clef": true }, {})).toBe(true);
  });
});
