import { describe, expect, it } from "vitest";
import { lessonClockOpen, lessonTimeBar } from "../src/lib/lessonClock";
import { lessonView } from "../src/lib/lessonView";

describe("lesson time bar", () => {
  it("marks the 3000 ms correct window on a 7000 ms bar", () => {
    expect(lessonTimeBar(0)).toEqual({
      head: 0,
      mark: 3000 / 7000,
      caption: "On time.",
    });
  });

  it("stays on time at 3000 ms", () => {
    expect(lessonTimeBar(3000).caption).toBe("On time.");
    expect(lessonTimeBar(3000).head).toBe(3000 / 7000);
  });

  it("says the note still counts as late after 3000 ms", () => {
    expect(lessonTimeBar(3001)).toEqual({
      head: 3001 / 7000,
      mark: 3000 / 7000,
      caption: "Still counts, as late.",
    });
  });

  it("clamps the playhead at 7000 ms", () => {
    expect(lessonTimeBar(9000).head).toBe(1);
  });
});

describe("lesson clock open", () => {
  it("opens only while a started note is waiting to be played", () => {
    expect(lessonClockOpen("idle")).toBe(false);
    expect(lessonClockOpen("playing")).toBe(true);
    expect(lessonClockOpen("flash")).toBe(false);
    expect(lessonClockOpen("repair")).toBe(false);
    expect(lessonClockOpen("found")).toBe(false);
    expect(lessonClockOpen("done")).toBe(false);
  });
});

describe("lesson repair view", () => {
  it("lights the expected key during repair even when the lesson hides the guide", () => {
    expect(
      lessonView({
        current: 64,
        flash: null,
        listenMidi: null,
        showGuide: false,
        repairing: true,
      }).guide,
    ).toBe(64);
  });
});
