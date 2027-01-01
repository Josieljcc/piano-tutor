import { completedMap } from "../store";
import { catalogProgress } from "../unlock";
import type { Status } from "../judge/rules";
import { readTutorAttempt, type TutorAttemptRead } from "./judged";
import { parseProposedTask } from "./schema";
import { acceptTask, allowedTasks } from "./tasks";

export type WeakSpot = {
  midi: number;
  name: string;
  status: Status;
};

export const TUTOR_TOOLS = [
  "get_last_attempt",
  "get_weak_spots",
  "get_progress",
  "list_allowed_tasks",
  "propose_task",
] as const;

export function getProgress() {
  const catalog = catalogProgress(completedMap("lesson"), completedMap("slice"));
  return {
    lessons: catalog.lessons.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      open: lesson.open,
      passed: lesson.passed,
    })),
    slices: catalog.slices.map((slice) => ({
      id: slice.id,
      title: slice.title,
      open: slice.open,
      passed: slice.passed,
    })),
  };
}

export function applyTutorTool(
  read: TutorAttemptRead,
  name: string,
  args: unknown,
): unknown {
  if (name === "get_last_attempt") return read;
  if (name === "get_weak_spots") {
    if (read.state !== "judged") return read;
    return read.attempt.notes
      .filter((note) => note.status !== "correct")
      .map((note) => ({
        midi: note.midi,
        name: note.name,
        status: note.status,
      }));
  }
  if (name === "get_progress") return getProgress();
  if (name === "list_allowed_tasks") {
    if (read.state !== "judged") return read;
    return allowedTasks(
      read.attempt,
      completedMap("lesson"),
      completedMap("slice"),
    );
  }
  if (name === "propose_task") {
    if (!parseProposedTask(args)) {
      return { error: "Task rejected. Use a closed template." };
    }
    if (read.state === "missing") {
      return { error: "No judged attempt is saved yet." };
    }
    if (read.state === "unreadable") {
      return { error: "The last judged attempt could not be read." };
    }
    return acceptTask(
      args,
      read.attempt,
      completedMap("lesson"),
      completedMap("slice"),
    );
  }
  return { error: "Unknown tool." };
}

export function runTutorTool(name: string, args: unknown): unknown {
  return applyTutorTool(readTutorAttempt(), name, args);
}

export function proposeTask(value: unknown): unknown {
  return runTutorTool("propose_task", value);
}
