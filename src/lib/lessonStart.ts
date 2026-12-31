export type IdleLessonResult = "ignore" | "start";

export function idleLessonKey(
  expectedMidi: number,
  playedMidi: number,
): IdleLessonResult {
  return playedMidi === expectedMidi ? "start" : "ignore";
}
