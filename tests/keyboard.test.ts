import { describe, expect, it } from "vitest";
import { keyFace } from "../src/lib/notes";

describe("keyboard labels", () => {
  it("prints short C labels that fit a white key", () => {
    expect(keyFace(48)).toBe("C3");
    expect(keyFace(60)).toBe("C4");
    expect(keyFace(72)).toBe("C5");
  });

  it("leaves other white keys unlabeled", () => {
    expect(keyFace(62)).toBe("");
    expect(keyFace(64)).toBe("");
  });
});
