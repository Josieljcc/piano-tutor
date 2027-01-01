import { nextOpenTitle } from "../unlock";
import { readTutorAttempt } from "./judged";
import { tutorFactBrief } from "./prompt";
import type { ProposedTask } from "./schema";
import { getProgress, listAllowedTasks } from "./tools";

export function currentTutorContext(): {
  brief: string;
  attemptId: string | null;
  fallbackTask: ProposedTask | null;
} {
  const read = readTutorAttempt();
  const progress = getProgress();
  const nextOpen = nextOpenTitle(progress.lessons, progress.slices);
  if (read.state === "missing") {
    return {
      brief: tutorFactBrief({ state: "missing" }),
      attemptId: null,
      fallbackTask: null,
    };
  }
  if (read.state === "unreadable") {
    return {
      brief: tutorFactBrief({ state: "unreadable" }),
      attemptId: read.id,
      fallbackTask: null,
    };
  }
  const tasks = listAllowedTasks();
  return {
    brief: tutorFactBrief({
      state: "judged",
      attempt: read.attempt,
      nextOpen,
      tasks,
    }),
    attemptId: read.attempt.id,
    fallbackTask: tasks[0] ?? null,
  };
}
