import { rangedSlice, type Slice } from "../content";

export function weakestBarLoop(
  slice: Slice,
  attempt: { results: string[]; fromBar?: number; toBar?: number },
): { fromBar: number; toBar: number } | null {
  const ranged = rangedSlice(slice, attempt.fromBar, attempt.toBar);
  if (!ranged || ranged.notes.length !== attempt.results.length) return null;
  const originBar = attempt.fromBar ?? 1;
  const misses = new Map<number, number>();
  attempt.results.forEach((status, index) => {
    if (status === "correct") return;
    const measure = ranged.notes[index]?.measure;
    if (measure == null) return;
    const bar = originBar + measure;
    misses.set(bar, (misses.get(bar) ?? 0) + 1);
  });
  if (misses.size === 0) return null;
  let bestBar = originBar;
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
