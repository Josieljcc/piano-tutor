import { describe, expect, it } from "vitest";
import { tutorFactBrief, tutorSpeakNow, tutorSystemPrompt } from "../src/server/tutor/prompt";

describe("tutor prompt", () => {
  it("puts judge facts, missed notes, and allowed tasks in the brief", () => {
    const brief = tutorFactBrief({
      attempt: {
        id: "middle-c",
        kind: "lesson",
        results: ["correct", "wrong", "wrong", "correct"],
        score: 0.5,
        passed: false,
        expected: [60, 60, 60, 60],
      },
      title: "Middle C",
      weak: [
        { midi: 60, name: "Middle C", status: "wrong" },
        { midi: 60, name: "Middle C", status: "wrong" },
      ],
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
      attempt: {
        id: "ode-rh-1",
        kind: "slice",
        results: ["wrong", "late", "correct", "correct"],
        score: 0.5,
        passed: false,
        expected: [67, 65, 64, 62],
        fromBar: 2,
        toBar: 2,
        tempoBpm: 52,
      },
      title: "Right hand · phrase 1",
      weak: [
        { midi: 67, name: "G4", status: "wrong" },
        { midi: 65, name: "F4", status: "late" },
      ],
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

  it("tells the model the player already saw the marks and forbids fingering", () => {
    expect(tutorSystemPrompt()).toContain("already saw");
    expect(tutorSystemPrompt()).toContain("fingering");
    expect(tutorSystemPrompt()).toContain("propose_task");
    expect(tutorSpeakNow()).toContain("propose_task");
    expect(tutorSpeakNow()).not.toContain("Name the judge marks");
  });
});
