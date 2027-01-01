import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");

function read(path: string): string {
  return readFileSync(resolve(root, path), "utf8");
}

describe("agent environment", () => {
  it("keeps the agent contract, judge windows, and loopback bind in place", () => {
    const agents = read("AGENTS.md");
    const spec = read("docs/spec.md");
    const judgeRule = read(".cursor/rules/judge.mdc");

    expect(agents).toContain("Code judges MIDI");
    expect(agents).toContain("127.0.0.1");
    expect(agents).toContain("small and reviewable");
    expect(spec).toContain("Ode to Joy");
    expect(spec).toContain("3000 ms");
    expect(spec).toContain("200 ms before the beat");
    expect(spec).toContain("750 ms after the beat");
    expect(judgeRule).toContain("750 ms after the beat");
    expect(spec).toContain("closes when the next chord opens");
    expect(judgeRule).toContain("3000 ms");
    expect(judgeRule).toContain("200 ms early");
    expect(read("docs/adr/0003-judge-owns-correctness.md")).toContain(
      "Code judges notes",
    );
  });

  it("keeps the practice room layout classes", () => {
    const css = read("src/app/globals.css");
    expect(css).toContain(".grid.cards");
    expect(css).toContain(".card.next");
    expect(css).toContain(".room");
    expect(css).toContain(".keyboard");
  });
});
