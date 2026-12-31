import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");

function read(path: string): string {
  return readFileSync(resolve(root, path), "utf8");
}

describe("tutor contract evals", () => {
  it("keeps grading tools out of the published tutor contract", () => {
    const agents = read("AGENTS.md");
    const spec = read("docs/spec.md");
    const rule = read(".cursor/rules/tutor.mdc");

    for (const text of [agents, spec, rule]) {
      expect(text).toContain("get_last_attempt");
      expect(text).toContain("propose_task");
      expect(text).not.toContain("grade_note");
    }
  });
});
