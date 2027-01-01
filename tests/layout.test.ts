import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");

function read(path: string): string {
  return readFileSync(resolve(root, path), "utf8");
}

describe("practice layout", () => {
  it("keeps the practice room layout classes", () => {
    const css = read("src/app/globals.css");
    expect(css).toContain(".grid.cards");
    expect(css).toContain(".card.next");
    expect(css).toContain(".room");
    expect(css).toContain("--white-key");
  });

  it("lets the card grid and practice room own spacing", () => {
    const css = read("src/app/globals.css");
    expect(css).toMatch(/\.grid\.cards\s+\.card\s*\{[^}]*margin:\s*0/);
    expect(css).toMatch(/\.keyboard\s*\{[^}]*\}/);
    expect(css.match(/\.keyboard\s*\{[^}]*\}/)?.[0]).not.toContain("margin-top");
    expect(css).toMatch(/\.room\s*>\s*:is\(h1,\s*p\)\s*\{[^}]*margin:\s*0/);
  });

  it("keeps keyboard geometry on CSS variables", () => {
    const css = read("src/app/globals.css");
    const keyboard = read("src/components/Keyboard.tsx");
    expect(css).toContain("--white-key:");
    expect(css).toContain("--black-key:");
    expect(css).toMatch(/\.key\.white\s*\{[^}]*width:\s*var\(--white-key\)/);
    expect(css).toMatch(/\.key\.black\s*\{[^}]*width:\s*var\(--black-key\)/);
    expect(keyboard).toContain("var(--white-key)");
    expect(keyboard).toContain("var(--black-key)");
    expect(keyboard).not.toMatch(/index \* 48/);
    expect(keyboard).not.toMatch(/left \* 48 - 14/);
  });

  it("keeps primary button labels readable in both themes", () => {
    const css = read("src/app/globals.css");
    expect(contrast(themeColor(css, "dark", "--accent-text"), themeColor(css, "dark", "--accent"))).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrast(themeColor(css, "light", "--accent-text"), themeColor(css, "light", "--accent"))).toBeGreaterThanOrEqual(
      4.5,
    );
  });
});

function themeBlock(css: string, theme: "dark" | "light"): string {
  const pattern =
    theme === "dark"
      ? /:root\s*\{([^}]+)\}/
      : /:root\[data-theme="light"\]\s*\{([^}]+)\}/;
  const match = css.match(pattern);
  if (!match) throw new Error(`missing ${theme} theme`);
  return match[1];
}

function themeColor(css: string, theme: "dark" | "light", name: string): string {
  const match = themeBlock(css, theme).match(
    new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`),
  );
  if (!match) throw new Error(`missing ${name} in ${theme} theme`);
  return match[1];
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
