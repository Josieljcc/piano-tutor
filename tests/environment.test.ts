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

  it("keeps primary button labels readable in both themes", () => {
    const css = read("src/app/globals.css");
    expect(contrast(primaryFill(css, "dark"), primaryLabel(css, "dark"))).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrast(primaryFill(css, "light"), primaryLabel(css, "light"))).toBeGreaterThanOrEqual(
      4.5,
    );
  });
});

function themeBlock(css: string, theme: "dark" | "light"): string {
  if (theme === "dark") {
    const match = css.match(/:root\s*\{([^}]+)\}/);
    if (!match) throw new Error("missing dark theme");
    return match[1];
  }
  const match = css.match(/:root\[data-theme="light"\]\s*\{([^}]+)\}/);
  if (!match) throw new Error("missing light theme");
  return match[1];
}

function cssVar(block: string, name: string): string | undefined {
  const match = block.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
  return match?.[1];
}

function primaryRule(css: string): string {
  const match = css.match(/button\.primary\s*\{([^}]+)\}/);
  if (!match) throw new Error("missing primary button");
  return match[1];
}

function resolveColor(css: string, theme: "dark" | "light", value: string): string {
  const hex = value.match(/#[0-9a-fA-F]{6}/);
  if (hex) return hex[0];
  const variable = value.match(/var\((--[a-z-]+)\)/);
  if (!variable) throw new Error(`unresolved color ${value}`);
  const resolved = cssVar(themeBlock(css, theme), variable[1]);
  if (!resolved) throw new Error(`missing ${variable[1]} in ${theme} theme`);
  return resolved;
}

function primaryFill(css: string, theme: "dark" | "light"): string {
  const background = primaryRule(css).match(/background:\s*([^;]+)/);
  if (!background) throw new Error("missing primary background");
  return resolveColor(css, theme, background[1]);
}

function primaryLabel(css: string, theme: "dark" | "light"): string {
  const color = primaryRule(css).match(/(?:^|[^-])color:\s*([^;]+)/);
  if (!color) throw new Error("missing primary color");
  return resolveColor(css, theme, color[1]);
}

function contrast(foreground: string, background: string): number {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

function luminance(hex: string): number {
  const value = Number.parseInt(hex.slice(1), 16);
  const channel = (shift: number) => {
    const sample = ((value >> shift) & 255) / 255;
    return sample <= 0.03928 ? sample / 12.92 : ((sample + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(16) + 0.7152 * channel(8) + 0.0722 * channel(0);
}
