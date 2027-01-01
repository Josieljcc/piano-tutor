export function lessonElapsedMs(input: {
  answered: number;
  flashing: boolean;
  startedAt: number;
  now: number;
}): number {
  if (input.answered === 0 || input.flashing) return 0;
  return input.now - input.startedAt;
}

export function lessonTimeoutOpen(input: {
  answered: number;
  done: boolean;
  flashing: boolean;
}): boolean {
  return input.answered > 0 && !input.done && !input.flashing;
}

export function lessonFlashAccepts(input: {
  flashing: boolean;
  midi: number;
  nextExpected: number | undefined;
}): boolean {
  if (!input.flashing) return true;
  return input.nextExpected === input.midi;
}
