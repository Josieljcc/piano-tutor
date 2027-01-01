import { sliceBarCount, type Slice } from "../content";
import type { JudgedNote } from "./judged";

export function weakestBarLoop(
  slice: Slice,
  notes: JudgedNote[],
  fromBar = 1,
): { fromBar: number; toBar: number } | null {
  if (notes.length === 0) return null;
  const lastBar = fromBar + sliceBarCount(slice) - 1;
  const misses = new Map<number, number>();
  for (const note of notes) {
    if (note.status === "correct") continue;
    const bar = fromBar + note.measure;
    if (bar < fromBar || bar > lastBar) continue;
    misses.set(bar, (misses.get(bar) ?? 0) + 1);
  }
  if (misses.size === 0) return null;
  let bestBar = fromBar;
  let bestCount = -1;
  for (const bar of [...misses.keys()].sort((a, b) => a - b)) {
    const count = misses.get(bar) ?? 0;
    if (count > bestCount) {
      bestBar = bar;
      bestCount = count;
    }
  }
  return { fromBar: bestBar, toBar: bestBar };
}

export function slowerTempo(lastTempo: number): number {
  if (!Number.isFinite(lastTempo)) return 32;
  return Math.max(32, Math.round(lastTempo) - 8);
}
