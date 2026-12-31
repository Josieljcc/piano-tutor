import { COUNT_IN_BEATS } from "./staff";

export function beatMs(tempoBpm: number): number {
  return 60000 / tempoBpm;
}

export function beatFromElapsed(elapsedMs: number, tempoBpm: number): number {
  return elapsedMs / beatMs(tempoBpm);
}

export function countInNumber(beat: number): number | null {
  if (beat >= 0 || beat < -COUNT_IN_BEATS) return null;
  return Math.ceil(-beat);
}

export function midiAtMs(nowAudio: number, beatZeroAudio: number): number {
  return (nowAudio - beatZeroAudio) * 1000;
}
