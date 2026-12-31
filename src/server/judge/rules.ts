export const LESSON_CORRECT_MS = 3000;
export const LESSON_LATE_MS = 7000;
export const SLICE_EARLY_MS = 200;
export const SLICE_CORRECT_AFTER_MS = 650;
export const SLICE_LATE_TAIL_MS = 1200;

export type Status = "correct" | "wrong" | "late";

export function passed(results: Status[]): boolean {
  if (results.length === 0) return false;
  const correct = results.filter((status) => status === "correct").length;
  return correct * 4 >= results.length * 3;
}

export function score(results: Status[]): number {
  if (results.length === 0) return 0;
  return results.filter((status) => status === "correct").length / results.length;
}
