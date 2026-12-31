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
    expect(SLICES.map((slice) => slice.id)).toEqual([
      "ode-rh-1",
      "ode-lh-1",
      "ode-ht-1",
      "ode-rh-2",
      "ode-lh-2",
      "ode-ht-2",
      "ode-rh-3",
      "ode-lh-3",
      "ode-ht-3",
      "ode-rh-4",
      "ode-lh-4",
      "ode-ht-4",
      "ode-full",
    ]);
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

  it("opens each phrase as right hand, then left hand, then both hands", () => {
    const rh1 = sliceById("ode-rh-1")!;
    const lh1 = sliceById("ode-lh-1")!;
    const ht1 = sliceById("ode-ht-1")!;
    const rh2 = sliceById("ode-rh-2")!;
    const lh2 = sliceById("ode-lh-2")!;
    const ht2 = sliceById("ode-ht-2")!;
    const lessons = { "treble-clef": true, "bass-clef": true };

    expect(sliceOpen(rh1, lessons, {})).toBe(true);
    expect(sliceOpen(lh1, lessons, {})).toBe(false);
    expect(sliceOpen(ht1, lessons, {})).toBe(false);
    expect(sliceOpen(rh2, lessons, { "ode-rh-1": true })).toBe(false);

    expect(sliceOpen(lh1, lessons, { "ode-rh-1": true })).toBe(true);
    expect(sliceOpen(ht1, lessons, { "ode-rh-1": true })).toBe(false);

    expect(
      sliceOpen(ht1, lessons, { "ode-rh-1": true, "ode-lh-1": true }),
    ).toBe(true);
    expect(
      sliceOpen(rh2, lessons, { "ode-rh-1": true, "ode-lh-1": true }),
    ).toBe(false);

    const part1 = {
      "ode-rh-1": true,
      "ode-lh-1": true,
      "ode-ht-1": true,
    };
    expect(sliceOpen(rh2, lessons, part1)).toBe(true);
    expect(sliceOpen(lh2, lessons, part1)).toBe(false);
    expect(sliceOpen(ht2, lessons, { ...part1, "ode-rh-2": true })).toBe(false);
    expect(
      sliceOpen(lh2, lessons, { ...part1, "ode-rh-2": true }),
    ).toBe(true);
    expect(
      sliceOpen(ht2, lessons, {
        ...part1,
        "ode-rh-2": true,
        "ode-lh-2": true,
      }),
    ).toBe(true);
    expect(
      sliceOpen(ht2, lessons, {
        "ode-rh-2": true,
        "ode-lh-2": true,
      }),
    ).toBe(false);
  });

  it("keeps a passed slice open and does not skip hands together", () => {
    const rh2 = sliceById("ode-rh-2")!;
    const lh2 = sliceById("ode-lh-2")!;
    const lessons = { "treble-clef": true, "bass-clef": true };
    const skipped = { "ode-rh-1": true, "ode-lh-1": true, "ode-rh-2": true };

    expect(sliceOpen(rh2, lessons, skipped)).toBe(true);
    expect(sliceOpen(lh2, lessons, skipped)).toBe(false);
  });

  it("keeps later hands-together slices locked until the previous hands-together slice", () => {
    const ht2 = sliceById("ode-ht-2")!;
    const lessons = { "treble-clef": true, "bass-clef": true };
    const laterHands = {
      "ode-rh-1": true,
      "ode-lh-1": true,
      "ode-rh-2": true,
      "ode-lh-2": true,
    };

    expect(sliceOpen(ht2, lessons, laterHands)).toBe(false);
    expect(
      sliceOpen(ht2, lessons, { ...laterHands, "ode-ht-1": true }),
    ).toBe(true);
  });
});
