import { describe, expect, it } from "vitest";
import { judgedNotes, parseStoredAttempt } from "../src/server/tutor/judged";
import {
  tutorFactBrief,
  tutorSpeakNow,
  tutorSystemPrompt,
  tutorUserPrompt,
} from "../src/server/tutor/prompt";

describe("tutor prompt", () => {
  it("puts judge facts, missed notes, and allowed tasks in the brief", () => {
    const brief = tutorFactBrief({
      state: "judged",
      attempt: {
        id: "middle-c",
        kind: "lesson",
        title: "Middle C",
        notes: [
          { midi: 60, name: "Middle C", startBeat: 0, measure: 0, status: "correct" },
          { midi: 60, name: "Middle C", startBeat: 1, measure: 0, status: "wrong" },
          { midi: 60, name: "Middle C", startBeat: 2, measure: 0, status: "wrong" },
          { midi: 60, name: "Middle C", startBeat: 3, measure: 0, status: "correct" },
        ],
        score: 0.5,
        passed: false,
      },
      nextOpen: "Hands together · phrase 1",
      tasks: [{ kind: "pitch_drill", midi: 60 }],
    });

    expect(brief).toContain("Middle C lesson");
    expect(brief).toContain("50 percent on time");
    expect(brief).toContain("1. Middle C: correct");
    expect(brief).toContain("2. Middle C: wrong");
    expect(brief).toContain("Missed: Middle C wrong; Middle C wrong");
    expect(brief).toContain("Hands together · phrase 1");
    expect(brief).toContain('{"kind":"pitch_drill","midi":60}');
    expect(brief).not.toContain("finger");
  });

  it("names the judged bar range and tempo for a slice loop", () => {
    const brief = tutorFactBrief({
      state: "judged",
      attempt: {
        id: "ode-rh-1",
        kind: "slice",
        title: "Right hand · phrase 1",
        notes: [
          { midi: 67, name: "G4", startBeat: 0, measure: 0, status: "wrong" },
          { midi: 65, name: "F4", startBeat: 1, measure: 0, status: "late" },
          { midi: 64, name: "E4", startBeat: 2, measure: 0, status: "correct" },
          { midi: 62, name: "D4", startBeat: 3, measure: 0, status: "correct" },
        ],
        score: 0.5,
        passed: false,
        fromBar: 2,
        toBar: 2,
        tempoBpm: 52,
      },
      nextOpen: "Hands together · phrase 1",
      tasks: [
        {
          kind: "bar_loop",
          sliceId: "ode-rh-1",
          fromBar: 2,
          toBar: 2,
        },
      ],
    });

    expect(brief).toContain("Bars: 2-2");
    expect(brief).toContain("Tempo: 52 BPM");
    expect(brief).toContain("Missed: G4 wrong; F4 late");
  });

  it("lists hands-together notes in play order", () => {
    const notes = judgedNotes({
      id: "ode-ht-1",
      kind: "slice",
      results: [
        "correct",
        "correct",
        "correct",
        "correct",
        "correct",
        "correct",
        "correct",
        "correct",
        "late",
        "correct",
      ],
      score: 0.9,
      passed: true,
      expected: [64, 64, 65, 67, 67, 65, 64, 62, 48, 55],
      tempoBpm: 52,
    });

    expect(notes?.map((note) => note.name)).toEqual([
      "E4",
      "C3",
      "E4",
      "F4",
      "G4",
      "G4",
      "G3",
      "F4",
      "E4",
      "D4",
    ]);
    expect(notes?.[1]).toMatchObject({ name: "C3", status: "late", measure: 0 });
  });

  it("treats a corrupt stored payload as unreadable", () => {
    expect(parseStoredAttempt("{")).toBeNull();
    expect(parseStoredAttempt({ id: "ode-rh-1" })).toBeNull();
    expect(
      parseStoredAttempt({
        id: "middle-c",
        kind: "lesson",
        results: ["correct"],
        score: 1,
        passed: true,
        expected: [60],
      }),
    ).toMatchObject({ id: "middle-c", kind: "lesson" });
  });

  it("keeps missing and unreadable attempts as different briefs", () => {
    expect(tutorFactBrief({ state: "missing" })).toContain(
      "No judged attempt is saved yet",
    );
    expect(tutorFactBrief({ state: "unreadable" })).toContain(
      "could not be read",
    );
  });

  it("tells the model the player already saw the marks and forbids fingering", () => {
    expect(tutorSystemPrompt()).toContain("already saw");
    expect(tutorSystemPrompt()).toContain("fingering");
    expect(tutorSystemPrompt()).toContain("propose_task");
    expect(tutorSpeakNow()).toContain("propose_task");
    expect(tutorSpeakNow()).not.toContain("Name the judge marks");
    expect(tutorUserPrompt("Middle C lesson")).toContain("Facts from the judge:");
    expect(tutorUserPrompt("Middle C lesson")).toContain("Middle C lesson");
  });
});
