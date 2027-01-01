import { completedMap } from "../store";
import { catalogProgress, nextOpenTitle } from "../unlock";
import { readTutorAttempt } from "./judged";
import { tutorFactBrief } from "./prompt";
import type { ProposedTask } from "./schema";
import { allowedTasks } from "./tasks";

export function currentTutorContext(): {
  brief: string;
  attemptId: string | null;
  fallbackTask: ProposedTask | null;
} {
  const read = readTutorAttempt();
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
  const progress = catalogProgress(completedMap("lesson"), completedMap("slice"));
  const tasks = allowedTasks(
    read.attempt,
    completedMap("lesson"),
    completedMap("slice"),
  );
  return {
    brief: tutorFactBrief({
      state: "judged",
      attempt: read.attempt,
      nextOpen: nextOpenTitle(progress.lessons, progress.slices),
      tasks,
    }),
    attemptId: read.attempt.id,
    fallbackTask: tasks[0] ?? null,
  };
}
