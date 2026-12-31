import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { mockTutorReply } from "../src/server/tutor/mock";

const root = resolve(import.meta.dirname, "..");

describe("tutor runtime evals", () => {
  it("keeps grading tools out of the tutor runtime", () => {
    const runtime = readFileSync(resolve(root, "src/server/tutor/runtime.ts"), "utf8");
    const tools = readFileSync(resolve(root, "src/server/tutor/tools.ts"), "utf8");
    expect(runtime).toContain("localhost:1234");
    expect(tools).toContain("propose_task");
    expect(tools).not.toContain("grade_note");
    expect(mockTutorReply().speech.length).toBeGreaterThan(0);
  });
});
