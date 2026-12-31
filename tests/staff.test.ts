import { describe, expect, it } from "vitest";
import {
  barBeats,
  noteGlyph,
  playheadX,
  staffLayout,
  stemUp,
} from "../src/lib/staff";

describe("staff layout", () => {
  it("places a two-bar phrase on three bar lines", () => {
    const layout = staffLayout({
      notes: [
        { startBeat: 0, durBeat: 1 },
        { startBeat: 7, durBeat: 1 },
      ],
      countIn: false,
    });
    expect(barBeats(layout.endBeat)).toEqual([0, 4, 8]);
    expect(layout.barX(0)).toBeLessThan(layout.beatX(0));
    expect(layout.barX(4) - layout.barX(0)).toBe(layout.beatX(4) - layout.beatX(0));
    expect(layout.width).toBeGreaterThan(layout.barX(8));
  });

  it("keeps the count-in playhead on the staff", () => {
    const layout = staffLayout({
      notes: [{ startBeat: 0, durBeat: 1 }],
      countIn: true,
    });
    expect(playheadX(layout, -4)).toBeGreaterThanOrEqual(16);
    expect(playheadX(layout, -1)).toBeLessThan(layout.beatX(0));
    expect(playheadX(layout, 0)).toBe(layout.beatX(0));
  });

  it("draws quarter, half, and whole notes from duration", () => {
    expect(noteGlyph(1)).toEqual({ hollow: false, stem: true });
    expect(noteGlyph(2)).toEqual({ hollow: true, stem: true });
    expect(noteGlyph(4)).toEqual({ hollow: true, stem: false });
    expect(noteGlyph(undefined)).toEqual({ hollow: false, stem: true });
  });

  it("stems up below the middle line and down on or above it", () => {
    expect(stemUp(3)).toBe(true);
    expect(stemUp(4)).toBe(false);
  });
});
