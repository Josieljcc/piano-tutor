import { lessonById, sliceBarCount, sliceById } from "../content";
import type { LastAttempt } from "../store";
import { nextOpenTitle } from "../unlock";
import { judgedNotes } from "./judged";
import { tutorFactBrief, type TutorBriefAttempt } from "./prompt";
import type { ProposedTask } from "./schema";
import { getProgress, listAllowedTasks } from "./tools";
import { readLastAttempt } from "../store";

export function currentTutorContext(): {
  brief: string;
  attemptId: string | null;
  fallbackTask: ProposedTask | null;
} {
  const attempt = readLastAttempt();
  const progress = getProgress();
  const tasks = listAllowedTasks();
  if (!attempt) {
    return {
      brief: tutorFactBrief({
        attempt: null,
        nextOpen: nextOpenTitle(progress.lessons, progress.slices),
        tasks,
      }),
      attemptId: null,
      fallbackTask: tasks[0] ?? null,
    };
  }
  const mapped = briefAttempt(attempt);
  return {
    brief: mapped
      ? tutorFactBrief({
          attempt: mapped,
          nextOpen: nextOpenTitle(progress.lessons, progress.slices),
          tasks,
        })
      : "The last judged attempt could not be read. Ask the player to play the phrase again.",
    attemptId: attempt.id,
    fallbackTask: tasks[0] ?? null,
  };
}

export function currentTutorBrief(): string {
  return currentTutorContext().brief;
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
