import { lessonById, sliceBarCount, sliceById } from "../content";
import type { LastAttempt } from "../store";
import { nextOpenTitle } from "../unlock";
import { judgedNotes } from "./judged";
import { tutorFactBrief, type TutorBriefAttempt } from "./prompt";
import { getLastAttempt, getProgress, listAllowedTasks } from "./tools";

export function currentTutorBrief(): string {
  const attempt = getLastAttempt();
  const progress = getProgress();
  return tutorFactBrief({
    attempt: attempt ? briefAttempt(attempt) : null,
    nextOpen: nextOpenTitle(progress.lessons, progress.slices),
    tasks: listAllowedTasks(),
  });
}

function briefAttempt(attempt: LastAttempt): TutorBriefAttempt | null {
  const notes = judgedNotes(attempt);
  if (!notes) return null;
  const slice = attempt.kind === "slice" ? sliceById(attempt.id) : undefined;
  const bars = slice ? sliceBarCount(slice) : undefined;
  return {
    kind: attempt.kind,
    title: attemptTitle(attempt),
    notes,
    score: attempt.score,
    passed: attempt.passed,
    fromBar: attempt.kind === "slice" ? (attempt.fromBar ?? 1) : undefined,
    toBar:
      attempt.kind === "slice"
        ? (attempt.toBar ?? attempt.fromBar ?? bars)
        : undefined,
    tempoBpm: attempt.tempoBpm,
  };
}

function attemptTitle(attempt: LastAttempt): string {
  if (attempt.kind === "lesson") {
    return lessonById(attempt.id)?.title ?? attempt.id;
  }
  return sliceById(attempt.id)?.title ?? attempt.id;
}
