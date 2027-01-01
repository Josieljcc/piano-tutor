import { LESSONS, SLICES, lessonById, sliceById, type Lesson, type Slice } from "./content";

export type PracticeStats = {
  attempts: number;
  bestScore: number;
  passed: boolean;
};

export type PracticeItem = {
  id: string;
  title: string;
  open: boolean;
  passed: boolean;
  attempts: number;
  bestScore: number;
  lockReason: string | null;
};

export type PracticeCatalog = {
  nextWork: string | null;
  nextWorkId: string | null;
  lessons: PracticeItem[];
  slices: PracticeItem[];
};

export function lessonOpen(
  lesson: Lesson,
  completed: Record<string, boolean>,
): boolean {
  return lessonMissingIds(lesson, completed).length === 0;
}

export function sliceOpen(
  slice: Slice,
  lessonsDone: Record<string, boolean>,
  slicesDone: Record<string, boolean>,
): boolean {
  if (slicesDone[slice.id]) return true;
  return sliceMissingIds(slice, lessonsDone, slicesDone).length === 0;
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
  return nextOpenItem(lessons, slices)?.title ?? null;
}

export function nextOpenItem<T extends { title: string; open: boolean; passed: boolean }>(
  lessons: T[],
  slices: T[],
): T | null {
  return (
    lessons.find((item) => item.open && !item.passed) ??
    slices.find((item) => item.open && !item.passed) ??
    null
  );
}

export function lessonLockReason(
  lesson: Lesson,
  completed: Record<string, boolean>,
): string | null {
  return lockSentence(
    lessonMissingIds(lesson, completed).map(
      (id) => lessonById(id)?.title ?? id,
    ),
  );
}

export function sliceLockReason(
  slice: Slice,
  lessonsDone: Record<string, boolean>,
  slicesDone: Record<string, boolean>,
): string | null {
  if (slicesDone[slice.id]) return null;
  return lockSentence(
    sliceMissingIds(slice, lessonsDone, slicesDone).map((id) => {
      return lessonById(id)?.title ?? sliceById(id)?.title ?? id;
    }),
  );
}

export function passedMap(
  ids: string[],
  progress: Record<string, { passed: boolean }>,
): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const id of ids) {
    if (progress[id]?.passed) out[id] = true;
  }
  return out;
}

export function practiceCatalog(
  progress: Record<string, PracticeStats>,
): PracticeCatalog {
  const lessonsDone = passedMap(
    LESSONS.map((lesson) => lesson.id),
    progress,
  );
  const slicesDone = passedMap(
    SLICES.map((slice) => slice.id),
    progress,
  );
  const lessons = LESSONS.map((lesson) => {
    const missing = lessonMissingIds(lesson, lessonsDone);
    return practiceItem(
      lesson,
      missing.length === 0,
      Boolean(lessonsDone[lesson.id]),
      progress,
      lockSentence(missing.map((id) => lessonById(id)?.title ?? id)),
    );
  });
  const slices = SLICES.map((slice) => {
    const passed = Boolean(slicesDone[slice.id]);
    const missing = passed
      ? []
      : sliceMissingIds(slice, lessonsDone, slicesDone);
    return practiceItem(
      slice,
      passed || missing.length === 0,
      passed,
      progress,
      lockSentence(
        missing.map((id) => lessonById(id)?.title ?? sliceById(id)?.title ?? id),
      ),
    );
  });
  const next = nextOpenItem(lessons, slices);
  return {
    nextWork: next?.title ?? null,
    nextWorkId: next?.id ?? null,
    lessons,
    slices,
  };
}

function lessonMissingIds(
  lesson: Lesson,
  completed: Record<string, boolean>,
): string[] {
  if (lesson.prereq == null || completed[lesson.prereq]) return [];
  return [lesson.prereq];
}

function sliceMissingIds(
  slice: Slice,
  lessonsDone: Record<string, boolean>,
  slicesDone: Record<string, boolean>,
): string[] {
  const missing: string[] = [];
  if (slice.requiresLesson && !lessonsDone[slice.requiresLesson]) {
    missing.push(slice.requiresLesson);
  }
  for (const id of slice.requiresSlices) {
    if (!slicesDone[id]) missing.push(id);
  }
  return missing;
}

function lockSentence(missing: string[]): string | null {
  if (missing.length === 0) return null;
  if (missing.length === 1) return `Pass ${missing[0]} first.`;
  return `Pass ${missing.slice(0, -1).join(", ")} and ${missing[missing.length - 1]} first.`;
}

function practiceItem(
  item: { id: string; title: string },
  open: boolean,
  passed: boolean,
  progress: Record<string, PracticeStats>,
  lockReason: string | null,
): PracticeItem {
  return {
    id: item.id,
    title: item.title,
    open,
    passed,
    attempts: progress[item.id]?.attempts ?? 0,
    bestScore: progress[item.id]?.bestScore ?? 0,
    lockReason,
  };
}
