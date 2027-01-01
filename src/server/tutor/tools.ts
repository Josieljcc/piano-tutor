import { LESSONS, SLICES, lessonById, sliceBarCount, sliceById } from "../content";
import type { Status } from "../judge/rules";
import { completedMap, readLastAttempt } from "../store";
import { catalogProgress, sliceOpen } from "../unlock";
import { judgedNotes, type JudgedNote } from "./judged";
import { slowerTempo, weakestBarLoop } from "./drills";
import { parseProposedTask, type ProposedTask } from "./schema";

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

export type TutorLastAttempt = {
  id: string;
  kind: "lesson" | "slice";
  score: number;
  passed: boolean;
  fromBar?: number;
  toBar?: number;
  tempoBpm?: number;
  notes: JudgedNote[];
};

export function getLastAttempt(): TutorLastAttempt | null {
  const attempt = readLastAttempt();
  if (!attempt) return null;
  const notes = judgedNotes(attempt);
  if (!notes) return null;
  return {
    id: attempt.id,
    kind: attempt.kind,
    score: attempt.score,
    passed: attempt.passed,
    fromBar: attempt.fromBar,
    toBar: attempt.toBar,
    tempoBpm: attempt.tempoBpm,
    notes,
  };
}

export function getWeakSpots(): WeakSpot[] {
  const attempt = readLastAttempt();
  if (!attempt) return [];
  const notes = judgedNotes(attempt);
  if (!notes) return [];
  return notes
    .filter((note) => note.status !== "correct")
    .map((note) => ({
      midi: note.midi,
      name: note.name,
      status: note.status,
    }));
}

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

export function listAllowedTasks(): ProposedTask[] {
  const attempt = readLastAttempt();
  if (attempt && !judgedNotes(attempt)) return [];
  const weak = getWeakSpots()[0];
  const tasks: ProposedTask[] = [];
  if (weak?.midi) tasks.push({ kind: "pitch_drill", midi: weak.midi });
  if (attempt?.kind === "slice") {
    const slice = sliceById(attempt.id);
    if (slice && openSlice(slice.id)) {
      const loop = weakestBarLoop(slice, attempt);
      if (loop) {
        tasks.push({
          kind: "bar_loop",
          sliceId: slice.id,
          fromBar: loop.fromBar,
          toBar: loop.toBar,
        });
      }
    }
    if (slice) {
      tasks.push({
        kind: "slow_tempo",
        tempoBpm: slowerTempo(attempt.tempoBpm ?? slice.tempoBpm),
      });
      const other = slice.hand === "rh" ? "lh" : "rh";
      const phrase = attempt.id.match(/^ode-(?:rh|lh|ht)-(\d)$/)?.[1];
      const targetId = phrase ? `ode-${other}-${phrase}` : null;
      const target = targetId ? sliceById(targetId) : undefined;
      if (target && openSlice(target.id)) {
        tasks.push({ kind: "change_hand", hand: other });
      }
    }
  } else if (attempt) {
    const lesson = lessonById(attempt.id);
    if (lesson?.steps[0]) {
      tasks.push({ kind: "pitch_drill", midi: lesson.steps[0] });
    }
  }
  return tasks;
}

export function proposeTask(value: unknown): ProposedTask | { error: string } {
  const task = parseProposedTask(value);
  if (!task) return { error: "Task rejected. Use a closed template." };
  if (task.kind === "bar_loop") {
    const slice = sliceById(task.sliceId);
    if (!slice || !openSlice(slice.id) || task.toBar > sliceBarCount(slice)) {
      return { error: "That bar loop is not open." };
    }
  }
  if (task.kind === "change_hand") {
    const attempt = readLastAttempt();
    const phrase = attempt?.id.match(/^ode-(?:rh|lh|ht)-(\d)$/)?.[1];
    const prefix = task.hand === "lh" ? "lh" : task.hand === "both" ? "ht" : "rh";
    if (!phrase || !openSlice(`ode-${prefix}-${phrase}`)) {
      return { error: "That hand is not open." };
    }
  }
  if (task.kind === "pitch_drill" && !allowedPitch(task.midi)) {
    return { error: "Pitch is outside the current practice range." };
  }
  return task;
}

export function runTutorTool(name: string, args: unknown): unknown {
  if (name === "get_last_attempt") return getLastAttempt();
  if (name === "get_weak_spots") return getWeakSpots();
  if (name === "get_progress") return getProgress();
  if (name === "list_allowed_tasks") return listAllowedTasks();
  if (name === "propose_task") return proposeTask(args);
  return { error: "Unknown tool." };
}

function openSlice(id: string): boolean {
  const slice = sliceById(id);
  if (!slice) return false;
  return sliceOpen(slice, completedMap("lesson"), completedMap("slice"));
}

function allowedPitch(midi: number): boolean {
  return (
    LESSONS.some((lesson) => lesson.steps.includes(midi)) ||
    SLICES.some((slice) => slice.notes.some((note) => note.midi === midi))
  );
}
