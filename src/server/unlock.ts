import { LESSONS, SLICES, type Lesson, type Slice } from "./content";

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
