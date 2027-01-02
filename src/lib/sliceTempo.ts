export const SLICE_TEMPO_KEY = "piano-tutor-tempo";

export function clampSliceTempo(value: number): number {
  return Math.min(140, Math.max(32, Math.round(value)));
}

export function preferredSliceTempo(input: {
  queryTempo?: number;
  remembered?: number;
  fallback: number;
}): number {
  if (input.queryTempo != null && Number.isFinite(input.queryTempo)) {
    return clampSliceTempo(input.queryTempo);
  }
  if (input.remembered != null && Number.isFinite(input.remembered)) {
    return clampSliceTempo(input.remembered);
  }
  return clampSliceTempo(input.fallback);
}

export function parseSliceTempos(raw: string | null): Record<string, number> {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw) as unknown;
    if (value == null || typeof value !== "object" || Array.isArray(value)) {
      return {};
    }
    const out: Record<string, number> = {};
    for (const [id, tempo] of Object.entries(value)) {
      if (typeof tempo === "number" && Number.isFinite(tempo)) {
        out[id] = clampSliceTempo(tempo);
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function serializeSliceTempos(tempos: Record<string, number>): string {
  return JSON.stringify(tempos);
}

export function readSliceTempo(sliceId: string): number | undefined {
  if (typeof window === "undefined") return undefined;
  return parseSliceTempos(window.localStorage.getItem(SLICE_TEMPO_KEY))[sliceId];
}

export function writeSliceTempo(sliceId: string, tempo: number): void {
  if (typeof window === "undefined") return;
  const next = parseSliceTempos(window.localStorage.getItem(SLICE_TEMPO_KEY));
  next[sliceId] = clampSliceTempo(tempo);
  window.localStorage.setItem(SLICE_TEMPO_KEY, serializeSliceTempos(next));
}

export function startSliceTempo(
  sliceId: string,
  queryTempo: number | undefined,
  fallback: number,
): number {
  const next = preferredSliceTempo({
    queryTempo,
    remembered: readSliceTempo(sliceId),
    fallback,
  });
  if (queryTempo != null && Number.isFinite(queryTempo)) {
    writeSliceTempo(sliceId, next);
  }
  return next;
}
