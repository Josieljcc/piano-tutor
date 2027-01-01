import { LESSONS, SLICES, lessonById, sliceBarCount, sliceById } from "../content";
import { sliceOpen } from "../unlock";
import { slowerTempo, weakestBarLoop } from "./drills";
import type { TutorAttempt } from "./judged";
import { parseProposedTask, type ProposedTask } from "./schema";

export function allowedTasks(
  attempt: TutorAttempt,
  lessonsDone: Record<string, boolean>,
  slicesDone: Record<string, boolean>,
): ProposedTask[] {
  const tasks: ProposedTask[] = [];
  const weak = attempt.notes.find((note) => note.status !== "correct");
  if (weak) tasks.push({ kind: "pitch_drill", midi: weak.midi });
  if (attempt.kind === "slice") {
    const slice = sliceById(attempt.id);
    if (slice && sliceOpen(slice, lessonsDone, slicesDone)) {
      const loop = weakestBarLoop(slice, attempt.notes, attempt.fromBar ?? 1);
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
      if (target && sliceOpen(target, lessonsDone, slicesDone)) {
        tasks.push({ kind: "change_hand", hand: other });
      }
    }
  } else {
    const lesson = lessonById(attempt.id);
    if (lesson?.steps[0]) {
      tasks.push({ kind: "pitch_drill", midi: lesson.steps[0] });
    }
  }
  return tasks;
}

export function acceptTask(
  value: unknown,
  attempt: TutorAttempt,
  lessonsDone: Record<string, boolean>,
  slicesDone: Record<string, boolean>,
): ProposedTask | { error: string } {
  const task = parseProposedTask(value);
  if (!task) return { error: "Task rejected. Use a closed template." };
  if (task.kind === "bar_loop") {
    const slice = sliceById(task.sliceId);
    if (
      !slice ||
      !sliceOpen(slice, lessonsDone, slicesDone) ||
      task.toBar > sliceBarCount(slice)
    ) {
      return { error: "That bar loop is not open." };
    }
  }
  if (task.kind === "change_hand") {
    const phrase = attempt.id.match(/^ode-(?:rh|lh|ht)-(\d)$/)?.[1];
    const prefix = task.hand === "lh" ? "lh" : task.hand === "both" ? "ht" : "rh";
    const target = phrase ? sliceById(`ode-${prefix}-${phrase}`) : undefined;
    if (!target || !sliceOpen(target, lessonsDone, slicesDone)) {
      return { error: "That hand is not open." };
    }
  }
  if (task.kind === "pitch_drill" && !allowedPitch(task.midi)) {
    return { error: "Pitch is outside the current practice range." };
  }
  return task;
}

function allowedPitch(midi: number): boolean {
  return (
    LESSONS.some((lesson) => lesson.steps.includes(midi)) ||
    SLICES.some((slice) => slice.notes.some((note) => note.midi === midi))
  );
}
