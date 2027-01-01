import { lessonById, rangedSlice, sliceBarCount, sliceById } from "../content";
import { noteName } from "../../lib/notes";
import type { Status } from "../judge/rules";
import { readLastAttempt, type LastAttempt } from "../store";

export type JudgedNote = {
  midi: number;
  name: string;
  startBeat: number;
  status: Status;
};

export type TutorAttempt = {
  id: string;
  kind: "lesson" | "slice";
  title: string;
  score: number;
  passed: boolean;
  notes: JudgedNote[];
  fromBar?: number;
  toBar?: number;
  tempoBpm?: number;
};

export type TutorAttemptRead =
  | { state: "missing" }
  | { state: "unreadable"; id: string }
  | { state: "judged"; attempt: TutorAttempt };

export function readTutorAttempt(): TutorAttemptRead {
  const stored = readLastAttempt();
  if (!stored) return { state: "missing" };
  const notes = judgedNotes(stored);
  if (!notes) return { state: "unreadable", id: stored.id };
  return { state: "judged", attempt: tutorAttempt(stored, notes) };
}

function tutorAttempt(stored: LastAttempt, notes: JudgedNote[]): TutorAttempt {
  const slice = stored.kind === "slice" ? sliceById(stored.id) : undefined;
  const bars = slice ? sliceBarCount(slice) : undefined;
  return {
    id: stored.id,
    kind: stored.kind,
    title: attemptTitle(stored),
    score: stored.score,
    passed: stored.passed,
    notes,
    fromBar: stored.kind === "slice" ? (stored.fromBar ?? 1) : undefined,
    toBar:
      stored.kind === "slice"
        ? (stored.toBar ?? stored.fromBar ?? bars)
        : undefined,
    tempoBpm: stored.tempoBpm,
  };
}

function attemptTitle(stored: LastAttempt): string {
  if (stored.kind === "lesson") {
    return lessonById(stored.id)?.title ?? stored.id;
  }
  return sliceById(stored.id)?.title ?? stored.id;
}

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
