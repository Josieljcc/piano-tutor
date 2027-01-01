import { rangedSlice, sliceById } from "../content";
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
  const starts = startBeats(attempt);
  if (!starts || starts.length !== attempt.expected.length) return null;
  if (!aligned(attempt, starts)) return null;
  return attempt.expected
    .map((midi, index) => ({
      midi,
      name: noteName(midi),
      startBeat: starts[index],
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

function aligned(
  attempt: LastAttempt,
  starts: number[],
): boolean {
  if (starts.length !== attempt.expected.length) return false;
  if (attempt.kind === "lesson") return true;
  const slice = sliceById(attempt.id);
  if (!slice) return false;
  const ranged = rangedSlice(slice, attempt.fromBar, attempt.toBar);
  if (!ranged) return false;
  return ranged.notes.every(
    (note, index) => note.midi === attempt.expected[index],
  );
}

function startBeats(attempt: LastAttempt): number[] | null {
  if (attempt.kind === "lesson") {
    return attempt.expected.map((_, index) => index);
  }
  const slice = sliceById(attempt.id);
  if (!slice) return null;
  const ranged = rangedSlice(slice, attempt.fromBar, attempt.toBar);
  if (!ranged) return null;
  return ranged.notes.map((note) => note.startBeat);
}
