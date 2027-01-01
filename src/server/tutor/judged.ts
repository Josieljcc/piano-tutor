import { lessonById, rangedSlice, sliceBarCount, sliceById } from "../content";
import { noteName } from "../../lib/notes";
import type { Status } from "../judge/rules";
import { readLastAttempt, type LastAttempt } from "../store";

const STATUSES = new Set<Status>(["correct", "wrong", "late"]);

export type JudgedNote = {
  midi: number;
  name: string;
  startBeat: number;
  measure: number;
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
  let stored: LastAttempt | null;
  try {
    stored = readLastAttempt();
  } catch {
    return { state: "unreadable", id: "saved" };
  }
  if (!stored) return { state: "missing" };
  const parsed = parseStoredAttempt(stored);
  if (!parsed) {
    return {
      state: "unreadable",
      id: typeof stored.id === "string" ? stored.id : "saved",
    };
  }
  const notes = judgedNotes(parsed);
  if (!notes) return { state: "unreadable", id: parsed.id };
  const attempt = tutorAttempt(parsed, notes);
  if (!attempt) return { state: "unreadable", id: parsed.id };
  return { state: "judged", attempt };
}

export function parseStoredAttempt(value: unknown): LastAttempt | null {
  const row = asRecord(value);
  if (!row) return null;
  if (typeof row.id !== "string" || row.id.length === 0) return null;
  if (row.kind !== "lesson" && row.kind !== "slice") return null;
  if (!isStatusList(row.results) || !isMidiList(row.expected)) return null;
  if (typeof row.score !== "number" || typeof row.passed !== "boolean") {
    return null;
  }
  return {
    id: row.id,
    kind: row.kind,
    results: row.results,
    score: row.score,
    passed: row.passed,
    expected: row.expected,
    fromBar: optionalInt(row.fromBar),
    toBar: optionalInt(row.toBar),
    tempoBpm: optionalNumber(row.tempoBpm),
  };
}

function tutorAttempt(
  stored: LastAttempt,
  notes: JudgedNote[],
): TutorAttempt | null {
  if (stored.kind === "lesson") {
    const lesson = lessonById(stored.id);
    if (!lesson) return null;
    return {
      id: stored.id,
      kind: "lesson",
      title: lesson.title,
      score: stored.score,
      passed: stored.passed,
      notes,
      tempoBpm: stored.tempoBpm,
    };
  }
  const slice = sliceById(stored.id);
  if (!slice) return null;
  const bars = sliceBarCount(slice);
  return {
    id: stored.id,
    kind: "slice",
    title: slice.title,
    score: stored.score,
    passed: stored.passed,
    notes,
    fromBar: stored.fromBar ?? 1,
    toBar: stored.toBar ?? stored.fromBar ?? bars,
    tempoBpm: stored.tempoBpm,
  };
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
      measure: note.measure,
      status: attempt.results[index],
      index,
    }))
    .sort((left, right) => {
      if (left.startBeat !== right.startBeat) {
        return left.startBeat - right.startBeat;
      }
      return left.index - right.index;
    })
    .map(({ midi, name, startBeat, measure, status }) => ({
      midi,
      name,
      startBeat,
      measure,
      status,
    }));
}

function scoreNotes(
  attempt: LastAttempt,
): { midi: number; startBeat: number; measure: number }[] | null {
  if (attempt.kind === "lesson") {
    const lesson = lessonById(attempt.id);
    if (!lesson || lesson.steps.length !== attempt.expected.length) return null;
    return lesson.steps.map((midi, index) => ({
      midi,
      startBeat: index,
      measure: 0,
    }));
  }
  const slice = sliceById(attempt.id);
  if (!slice) return null;
  const ranged = rangedSlice(slice, attempt.fromBar, attempt.toBar);
  if (!ranged) return null;
  return ranged.notes.map((note) => ({
    midi: note.midi,
    startBeat: note.startBeat,
    measure: note.measure,
  }));
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value === "string") {
    try {
      return asRecord(JSON.parse(value) as unknown);
    } catch {
      return null;
    }
  }
  if (!value || typeof value !== "object") return null;
  return value as Record<string, unknown>;
}

function isStatusList(value: unknown): value is Status[] {
  return (
    Array.isArray(value) &&
    value.every((item) => typeof item === "string" && STATUSES.has(item as Status))
  );
}

function isMidiList(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.every((item) => typeof item === "number" && Number.isInteger(item))
  );
}

function optionalInt(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) ? value : undefined;
}

function optionalNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}
