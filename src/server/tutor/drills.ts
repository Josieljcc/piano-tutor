export function weakestBarLoop(
  notes: { measure: number }[],
  results: string[],
  originBar: number,
): { fromBar: number; toBar: number } | null {
  const misses = new Map<number, number>();
  results.forEach((status, index) => {
    if (status === "correct") return;
    const measure = notes[index]?.measure;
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
