import { describe, expect, it } from "vitest";
import {
  judgeLesson,
  judgeSlice,
  judgeSliceMatch,
} from "../src/server/judge/judge";
import { passed } from "../src/server/judge/rules";

describe("lesson judge", () => {
  it("marks a timely right pitch correct", () => {
    expect(
      judgeLesson([60], [{ kind: "note", midi: 60, elapsedMs: 400 }]),
    ).toEqual(["correct"]);
  });

  it("marks a late right pitch late", () => {
    expect(
      judgeLesson([60], [{ kind: "note", midi: 60, elapsedMs: 3001 }]),
    ).toEqual(["late"]);
  });

  it("marks a wrong pitch wrong even when it is fast", () => {
    expect(
      judgeLesson([60], [{ kind: "note", midi: 62, elapsedMs: 100 }]),
    ).toEqual(["wrong"]);
  });

  it("marks silence late", () => {
    expect(
      judgeLesson(
        [60, 62],
        [
          { kind: "note", midi: 60, elapsedMs: 200 },
          { kind: "timeout", elapsedMs: 7000 },
        ],
      ),
    ).toEqual(["correct", "late"]);
  });
});

describe("slice judge", () => {
  const notes = [
    { midi: 64, startBeat: 0 },
    { midi: 64, startBeat: 1 },
  ];

  it("marks an on-time attack correct", () => {
    expect(judgeSlice(notes, [{ midi: 64, atMs: 0 }], 60)[0]).toBe("correct");
  });

  it("marks a first-chord attack 100 ms early correct", () => {
    expect(judgeSlice(notes, [{ midi: 64, atMs: -100 }], 60)[0]).toBe("correct");
  });

  it("marks a right pitch at 750 ms correct", () => {
    expect(judgeSlice(notes, [{ midi: 64, atMs: 750 }], 60)[0]).toBe("correct");
  });

  it("marks a right pitch after 750 ms late", () => {
    expect(judgeSlice(notes, [{ midi: 64, atMs: 751 }], 60)[0]).toBe("late");
  });

  it("marks an unmatched pitch wrong", () => {
    expect(judgeSlice(notes, [{ midi: 60, atMs: 0 }], 60)[0]).toBe("wrong");
  });

  it("marks a matched attack and an extra chord key from the same assignment", () => {
    const chord = [
      { midi: 64, startBeat: 0 },
      { midi: 48, startBeat: 0 },
    ];
    expect(
      judgeSliceMatch(
        chord,
        [
          { midi: 64, atMs: 10 },
          { midi: 50, atMs: 20 },
          { midi: 48, atMs: 30 },
        ],
        60,
      ),
    ).toMatchObject({
      notes: ["correct", "correct"],
      attacks: [
        { midi: 64, status: "correct", assigned: 0 },
        { midi: 50, status: "wrong", assigned: null },
        { midi: 48, status: "correct", assigned: 1 },
      ],
    });
    expect(judgeSliceMatch(chord, [], 60)).not.toHaveProperty("closeMs");
    expect(judgeSliceMatch(chord, [], 60)).not.toHaveProperty("inclusive");
    expect(judgeSliceMatch(chord, [], 60)).not.toHaveProperty("matched");
    expect(judgeSliceMatch(chord, [], 60)).not.toHaveProperty("events");
    expect(judgeSliceMatch(chord, [], 60)).not.toHaveProperty("assigned");
  });

  it("does not let an extra wrong key erase a right key in the same chord", () => {
    const chord = [
      { midi: 64, startBeat: 0 },
      { midi: 48, startBeat: 0 },
    ];
    expect(
      judgeSlice(
        chord,
        [
          { midi: 64, atMs: 10 },
          { midi: 50, atMs: 20 },
          { midi: 48, atMs: 30 },
        ],
        60,
      ),
    ).toEqual(["correct", "correct"]);
  });
});

describe("pass mark", () => {
  it("passes at 75 percent correct", () => {
    expect(passed(["correct", "correct", "correct", "late"])).toBe(true);
    expect(passed(["correct", "correct", "late", "late"])).toBe(false);
  });
});
