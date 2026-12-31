import { describe, expect, it } from "vitest";
import { idleLessonKey } from "../src/lib/lessonStart";

describe("idle lesson start", () => {
  it("ignores a wrong key while the lesson is idle", () => {
    expect(idleLessonKey(60, 62)).toBe("ignore");
  });

  it("starts on the first correct key", () => {
    expect(idleLessonKey(60, 60)).toBe("start");
  });
});
