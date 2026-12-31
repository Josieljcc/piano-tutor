import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");

function read(path: string): string {
  return readFileSync(resolve(root, path), "utf8");
}

describe("agent environment", () => {
  it("keeps the agent contract and MVP spec in place", () => {
    expect(read("AGENTS.md")).toContain("Code judges MIDI");
    expect(read("docs/spec.md")).toContain("Ode to Joy");
    expect(read("docs/adr/0003-judge-owns-correctness.md")).toContain(
      "Code judges notes",
    );
  });
});
