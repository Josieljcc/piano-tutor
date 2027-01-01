import { completedMap } from "../store";
import { catalogProgress, nextOpenTitle } from "../unlock";
import { readTutorAttempt, type TutorAttemptRead } from "./judged";
import { tutorFactBrief } from "./prompt";
import type { ProposedTask } from "./schema";
import { allowedTasks } from "./tasks";

export function currentTutorContext(): {
  brief: string;
  attemptId: string | null;
  fallbackTask: ProposedTask | null;
  read: TutorAttemptRead;
} {
  const read = readTutorAttempt();
  if (read.state === "missing") {
    return {
      brief: tutorFactBrief({ state: "missing" }),
      attemptId: null,
      fallbackTask: null,
      read,
    };
  }
  if (read.state === "unreadable") {
    return {
      brief: tutorFactBrief({ state: "unreadable" }),
      attemptId: read.id,
      fallbackTask: null,
      read,
    };
  }
  const lessonsDone = completedMap("lesson");
  const slicesDone = completedMap("slice");
  const progress = catalogProgress(lessonsDone, slicesDone);
  const tasks = allowedTasks(read.attempt, lessonsDone, slicesDone);
  return {
    brief: tutorFactBrief({
      state: "judged",
      attempt: read.attempt,
      nextOpen: nextOpenTitle(progress.lessons, progress.slices),
      tasks,
    }),
    attemptId: read.attempt.id,
    fallbackTask: tasks[0] ?? null,
    read,
  };
}
