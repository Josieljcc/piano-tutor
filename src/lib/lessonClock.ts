import { LESSON_CORRECT_MS, LESSON_LATE_MS } from "../server/judge/rules";

export type LessonPhase =
  | "idle"
  | "playing"
  | "flash"
  | "repair"
  | "found"
  | "done";

export function lessonElapsedMs(input: {
  answered: number;
  flashing: boolean;
  startedAt: number;
  now: number;
}): number {
  if (input.answered === 0 || input.flashing) return 0;
  return input.now - input.startedAt;
}

export function lessonClockOpen(phase: LessonPhase): boolean {
  return phase === "playing";
}

export function lessonTimeBar(elapsedMs: number): {
  head: number;
  mark: number;
  caption: string;
} {
  const clamped = Math.max(0, Math.min(elapsedMs, LESSON_LATE_MS));
  return {
    head: clamped / LESSON_LATE_MS,
    mark: LESSON_CORRECT_MS / LESSON_LATE_MS,
    caption: elapsedMs > LESSON_CORRECT_MS ? "Still counts, as late." : "On time.",
  };
}

export function lessonFlashAccepts(input: {
  flashing: boolean;
  midi: number;
  nextExpected: number | undefined;
}): boolean {
  if (!input.flashing) return true;
  return input.nextExpected === input.midi;
}
