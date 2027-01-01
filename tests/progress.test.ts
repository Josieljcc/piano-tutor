import { describe, expect, it } from "vitest";
import { lessonById, sliceById } from "../src/server/content";
import {
  lessonLockReason,
  nextOpenTitle,
  practiceCatalog,
  sliceLockReason,
} from "../src/server/unlock";

describe("practice progress", () => {
  it("names the missing lesson or slice before locked work opens", () => {
    const d4 = lessonById("d4-e4");
    const lh2 = sliceById("ode-lh-2");
    expect(d4).toBeDefined();
    expect(lh2).toBeDefined();
    expect(lessonLockReason(d4!, {})).toBe("Pass Middle C first.");
    expect(lessonLockReason(d4!, { "middle-c": true })).toBeNull();
    expect(
      sliceLockReason(lh2!, { "bass-clef": true, "treble-clef": true }, {
        "ode-rh-1": true,
        "ode-lh-1": true,
        "ode-ht-1": true,
        "ode-rh-2": true,
      }),
    ).toBeNull();
    expect(
      sliceLockReason(lh2!, { "bass-clef": true }, { "ode-rh-2": true }),
    ).toBe("Pass Hands together · phrase 1 first.");
  });

  it("shows attempts, best score, next work, and lock reasons", () => {
    const catalog = practiceCatalog({
      "middle-c": {
        id: "middle-c",
        attempts: 3,
        bestScore: 1,
        passed: true,
      },
      "ode-ht-1": {
        id: "ode-ht-1",
        attempts: 4,
        bestScore: 0,
        passed: false,
      },
    });
    expect(catalog.nextWork).toBe("D4 and E4");
    expect(catalog.lessons[0]).toMatchObject({
      id: "middle-c",
      attempts: 3,
      bestScore: 1,
      passed: true,
      lockReason: null,
    });
    expect(catalog.lessons[1]).toMatchObject({
      id: "d4-e4",
      attempts: 0,
      bestScore: 0,
      open: true,
      lockReason: null,
    });
    expect(catalog.slices.find((slice) => slice.id === "ode-ht-1")).toMatchObject({
      attempts: 4,
      bestScore: 0,
      passed: false,
    });
    expect(catalog.slices.find((slice) => slice.id === "ode-lh-2")?.lockReason).toBe(
      "Pass Bass clef, Right hand · phrase 2 and Hands together · phrase 1 first.",
    );
    expect(
      nextOpenTitle(catalog.lessons, catalog.slices),
    ).toBe("D4 and E4");
  });
});
