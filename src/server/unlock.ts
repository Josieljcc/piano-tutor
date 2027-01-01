import { LESSONS, SLICES, lessonById, sliceById, type Lesson, type Slice } from "./content";
import type { ProgressRow } from "./store";

export function lessonOpen(
  lesson: Lesson,
  completed: Record<string, boolean>,
): boolean {
  return lesson.prereq == null || Boolean(completed[lesson.prereq]);
}

export function sliceOpen(
  slice: Slice,
  lessonsDone: Record<string, boolean>,
  slicesDone: Record<string, boolean>,
): boolean {
  if (slicesDone[slice.id]) return true;
  if (slice.requiresLesson && !lessonsDone[slice.requiresLesson]) return false;
  return slice.requiresSlices.every((id) => slicesDone[id]);
}

export function catalogProgress(
  lessonsDone: Record<string, boolean>,
  slicesDone: Record<string, boolean>,
) {
  return {
    lessons: LESSONS.map((lesson) => ({
      ...lesson,
      open: lessonOpen(lesson, lessonsDone),
      passed: Boolean(lessonsDone[lesson.id]),
    })),
    slices: SLICES.map((slice) => ({
      ...slice,
      open: sliceOpen(slice, lessonsDone, slicesDone),
      passed: Boolean(slicesDone[slice.id]),
    })),
  };
}

export function nextOpenTitle(
  lessons: { title: string; open: boolean; passed: boolean }[],
  slices: { title: string; open: boolean; passed: boolean }[],
): string | null {
  const lesson = lessons.find((item) => item.open && !item.passed);
  if (lesson) return lesson.title;
  const slice = slices.find((item) => item.open && !item.passed);
  return slice?.title ?? null;
}

export function lessonLockReason(
  lesson: Lesson,
  completed: Record<string, boolean>,
): string | null {
  if (lessonOpen(lesson, completed) || lesson.prereq == null) return null;
  return `Pass ${lessonById(lesson.prereq)?.title ?? lesson.prereq} first.`;
}

export function sliceLockReason(
  slice: Slice,
  lessonsDone: Record<string, boolean>,
  slicesDone: Record<string, boolean>,
): string | null {
  if (sliceOpen(slice, lessonsDone, slicesDone)) return null;
  const missing: string[] = [];
  if (slice.requiresLesson && !lessonsDone[slice.requiresLesson]) {
    missing.push(lessonById(slice.requiresLesson)?.title ?? slice.requiresLesson);
  }
  for (const id of slice.requiresSlices) {
    if (!slicesDone[id]) missing.push(sliceById(id)?.title ?? id);
  }
  if (missing.length === 0) return null;
  if (missing.length === 1) return `Pass ${missing[0]} first.`;
  return `Pass ${missing.slice(0, -1).join(", ")} and ${missing[missing.length - 1]} first.`;
}

export function practiceCatalog(progress: Record<string, ProgressRow>) {
  const lessonsDone = doneMap(
    LESSONS.map((lesson) => lesson.id),
    progress,
  );
  const slicesDone = doneMap(
    SLICES.map((slice) => slice.id),
    progress,
  );
  const catalog = catalogProgress(lessonsDone, slicesDone);
  return {
    nextWork: nextOpenTitle(catalog.lessons, catalog.slices),
    lessons: catalog.lessons.map((lesson) => ({
      ...lesson,
      attempts: progress[lesson.id]?.attempts ?? 0,
      bestScore: progress[lesson.id]?.bestScore ?? 0,
      lockReason: lessonLockReason(lesson, lessonsDone),
    })),
    slices: catalog.slices.map((slice) => ({
      ...slice,
      attempts: progress[slice.id]?.attempts ?? 0,
      bestScore: progress[slice.id]?.bestScore ?? 0,
      lockReason: sliceLockReason(slice, lessonsDone, slicesDone),
    })),
  };
}

function doneMap(
  ids: string[],
  progress: Record<string, ProgressRow>,
): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const id of ids) {
    if (progress[id]?.passed) out[id] = true;
  }
  return out;
}
