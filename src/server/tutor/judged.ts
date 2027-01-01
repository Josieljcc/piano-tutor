import { lessonById, rangedSlice, sliceById } from "../content";
import { noteName } from "../../lib/notes";
import type { Status } from "../judge/rules";
import type { LastAttempt } from "../store";

export type JudgedNote = {
  midi: number;
  name: string;
  startBeat: number;
  status: Status;
};

export function judgedNotes(attempt: LastAttempt): JudgedNote[] | null {
  if (attempt.expected.length !== attempt.results.length) return null;
  const score = scoreNotes(attempt);
  if (!score || score.length !== attempt.expected.length) return null;
  if (score.some((note, index) => note.midi !== attempt.expected[index])) {
    return null;
  }
  return score
    .map((note, index) => ({
      midi: note.midi,
      name: noteName(note.midi),
      startBeat: note.startBeat,
      status: attempt.results[index],
      index,
    }))
    .sort((left, right) => {
      if (left.startBeat !== right.startBeat) {
        return left.startBeat - right.startBeat;
      }
      return left.index - right.index;
    })
    .map(({ midi, name, startBeat, status }) => ({
      midi,
      name,
      startBeat,
      status,
    }));
}

function scoreNotes(
  attempt: LastAttempt,
): { midi: number; startBeat: number }[] | null {
  if (attempt.kind === "lesson") {
    const lesson = lessonById(attempt.id);
    if (!lesson || lesson.steps.length !== attempt.expected.length) return null;
    return lesson.steps.map((midi, index) => ({ midi, startBeat: index }));
  }
  const slice = sliceById(attempt.id);
  if (!slice) return null;
  const ranged = rangedSlice(slice, attempt.fromBar, attempt.toBar);
  if (!ranged) return null;
  return ranged.notes.map((note) => ({
    midi: note.midi,
    startBeat: note.startBeat,
  }));
}
