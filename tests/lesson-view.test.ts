import { describe, expect, it } from "vitest";
import { lessonView } from "../src/lib/lessonView";

describe("lesson view", () => {
  it("highlights the live target", () => {
    expect(
      lessonView({
        current: 62,
        flash: null,
        listenMidi: null,
        showGuide: true,
      }),
    ).toEqual({
      midi: 62,
      highlight: true,
      status: null,
      guide: 62,
      judged: [],
      showName: true,
    });
  });

  it("does not highlight a fallback Middle C after the lesson ends", () => {
    expect(
      lessonView({
        current: undefined,
        flash: null,
        listenMidi: null,
        showGuide: false,
        lastMidi: 48,
      }),
    ).toEqual({
      midi: 48,
      highlight: false,
      status: null,
      guide: null,
      judged: [],
      showName: false,
    });
  });
});
