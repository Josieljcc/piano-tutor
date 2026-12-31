export function beatMs(tempoBpm: number): number {
  return 60000 / tempoBpm;
}

export function beatFromElapsed(elapsedMs: number, tempoBpm: number): number {
  return elapsedMs / beatMs(tempoBpm);
}

export function countInNumber(beat: number): 1 | 2 | 3 | 4 | null {
  if (beat >= 0 || beat < -4) return null;
  return Math.ceil(-beat) as 1 | 2 | 3 | 4;
}

export function midiAtMs(nowAudio: number, beatZeroAudio: number): number {
  return (nowAudio - beatZeroAudio) * 1000;
}
