import { describe, expect, it } from "vitest";
import { tutorFactBrief, tutorSpeakNow, tutorSystemPrompt } from "../src/server/tutor/prompt";

describe("tutor prompt", () => {
  it("puts judge facts, missed notes, and allowed tasks in the brief", () => {
    const brief = tutorFactBrief({
      attempt: {
        kind: "lesson",
        title: "Middle C",
        results: ["correct", "wrong", "wrong", "correct"],
        score: 0.5,
        passed: false,
        expected: [60, 60, 60, 60],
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
      attempt: {
        kind: "slice",
        title: "Right hand · phrase 1",
        results: ["wrong", "late", "correct", "correct"],
        score: 0.5,
        passed: false,
        expected: [67, 65, 64, 62],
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
    const brief = tutorFactBrief({
      attempt: {
        kind: "slice",
        title: "Hands together · phrase 1",
        results: ["correct", "correct", "late"],
        score: 2 / 3,
        passed: false,
        expected: [64, 64, 48],
        startBeats: [0, 1, 0],
        fromBar: 1,
        toBar: 2,
        tempoBpm: 52,
      },
      nextOpen: "Hands together · phrase 1",
      tasks: [],
    });

    expect(brief).toContain("1. E4: correct");
    expect(brief).toContain("2. C3: late");
    expect(brief).toContain("3. E4: correct");
    expect(brief).toContain("Missed: C3 late");
  });

  it("tells the model the player already saw the marks and forbids fingering", () => {
    expect(tutorSystemPrompt()).toContain("already saw");
    expect(tutorSystemPrompt()).toContain("fingering");
    expect(tutorSystemPrompt()).toContain("propose_task");
    expect(tutorSpeakNow()).toContain("propose_task");
    expect(tutorSpeakNow()).not.toContain("Name the judge marks");
  });
});
