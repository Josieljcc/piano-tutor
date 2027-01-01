import { describe, expect, it } from "vitest";
import {
  lessonElapsedMs,
  lessonFlashAccepts,
  lessonTimeoutOpen,
} from "../src/lib/lessonClock";

describe("lesson clock", () => {
  it("keeps the first idle key at elapsed 0", () => {
    expect(
      lessonElapsedMs({
        answered: 0,
        flashing: false,
        startedAt: 1000,
        now: 4000,
      }),
    ).toBe(0);
  });

  it("records a key during the flash at elapsed 0", () => {
    expect(
      lessonElapsedMs({
        answered: 1,
        flashing: true,
        startedAt: 1000,
        now: 1300,
      }),
    ).toBe(0);
  });

  it("starts the next note clock when that note appears", () => {
    expect(
      lessonElapsedMs({
        answered: 1,
        flashing: false,
        startedAt: 1400,
        now: 4100,
      }),
    ).toBe(2700);
  });

  it("does not run the late timeout while the judged note is still flashing", () => {
    expect(lessonTimeoutOpen({ answered: 1, done: false, flashing: true })).toBe(
      false,
    );
  });

  it("opens the late timeout after the next note appears", () => {
    expect(lessonTimeoutOpen({ answered: 1, done: false, flashing: false })).toBe(
      true,
    );
  });

  it("accepts a repeated pitch during the flash", () => {
    expect(
      lessonFlashAccepts({ flashing: true, midi: 60, nextExpected: 60 }),
    ).toBe(true);
  });

  it("ignores the still-lit previous key when the next note is different", () => {
    expect(
      lessonFlashAccepts({ flashing: true, midi: 62, nextExpected: 64 }),
    ).toBe(false);
  });

  it("accepts the next pitch if it is played during the flash", () => {
    expect(
      lessonFlashAccepts({ flashing: true, midi: 64, nextExpected: 64 }),
    ).toBe(true);
  });
});
