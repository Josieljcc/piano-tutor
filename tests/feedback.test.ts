import { describe, expect, it } from "vitest";
import {
  keyClass,
  sliceJudgedKeys,
  sliceStaffStatuses,
  staffInk,
} from "../src/lib/feedback";
import { holdNote, releaseNote, unionHeld } from "../src/lib/heldNotes";

describe("played-key feedback", () => {
  it("marks a held key", () => {
    expect(keyClass({ midi: 60, held: [60] })).toContain("held");
  });

  it("marks the guided key", () => {
    expect(keyClass({ midi: 60, held: [], lit: 60 })).toContain("lit");
  });

  it("marks a judged key", () => {
    expect(keyClass({ midi: 64, held: [], judged: "late" })).toContain("late");
  });
});

describe("staff ink", () => {
  it("highlights the current note", () => {
    expect(staffInk({ current: true })).toBe("#7dd3a7");
  });

  it("colors judged notes", () => {
    expect(staffInk({ current: false, status: "correct" })).toBe("#7dd3a7");
    expect(staffInk({ current: false, status: "late" })).toBe("#d3b07d");
    expect(staffInk({ current: false, status: "wrong" })).toBe("#e07a7a");
  });

  it("highlights a sounding note even after a wrong or late verdict", () => {
    expect(staffInk({ current: true, status: "wrong" })).toBe("#7dd3a7");
    expect(staffInk({ current: true, status: "late" })).toBe("#7dd3a7");
  });
});

describe("held notes", () => {
  it("holds a key once", () => {
    expect(holdNote(holdNote([], 60), 60)).toEqual([60]);
  });

  it("releases a held key", () => {
    expect(releaseNote([60, 64], 60)).toEqual([64]);
  });

  it("unions player and Listen holds without dropping either", () => {
    expect(unionHeld([60], [64], [60])).toEqual([60, 64]);
  });
});

describe("slice staff statuses", () => {
  const notes = [
    { midi: 64, startBeat: 0 },
    { midi: 64, startBeat: 1 },
  ];

  it("hides a premature late while the window is still open", () => {
    expect(
      sliceStaffStatuses({
        notes,
        results: ["late", "late"],
        events: [],
        playheadBeat: 0.2,
        tempoBpm: 60,
        running: true,
      }),
    ).toEqual([null, null]);
  });

  it("keeps a late attack visible while the window is still open", () => {
    expect(
      sliceStaffStatuses({
        notes,
        results: ["late", "late"],
        events: [{ midi: 64, atMs: 751 }],
        playheadBeat: 0.76,
        tempoBpm: 60,
        running: true,
      })[0],
    ).toBe("late");
  });

  it("shows late after the window closes with no attack", () => {
    expect(
      sliceStaffStatuses({
        notes,
        results: ["late", "late"],
        events: [],
        playheadBeat: 0.9,
        tempoBpm: 60,
        running: true,
      })[0],
    ).toBe("late");
  });
});

describe("slice judged keys", () => {
  it("colors each attacked key from the judge assignment", () => {
    expect(
      sliceJudgedKeys({
        notes: [
          { midi: 64, startBeat: 0 },
          { midi: 48, startBeat: 0 },
        ],
        events: [
          { midi: 64, atMs: 10 },
          { midi: 50, atMs: 20 },
          { midi: 48, atMs: 30 },
        ],
        tempoBpm: 60,
      }),
    ).toEqual([
      { midi: 64, status: "correct" },
      { midi: 50, status: "wrong" },
      { midi: 48, status: "correct" },
    ]);
  });
});
