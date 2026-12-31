import { describe, expect, it } from "vitest";
import { lessonElapsedMs, lessonTimeoutOpen } from "../src/lib/lessonClock";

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
});
