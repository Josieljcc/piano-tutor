import { NextResponse } from "next/server";
import { practiceCatalog } from "@/server/unlock";
import { readProgress } from "@/server/store";
import {
  LESSON_CORRECT_MS,
  LESSON_LATE_MS,
  SLICE_CORRECT_AFTER_MS,
  SLICE_EARLY_MS,
  SLICE_LATE_TAIL_MS,
} from "@/server/judge/rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({
    ...practiceCatalog(readProgress()),
    rules: {
      lessonCorrectMs: LESSON_CORRECT_MS,
      lessonLateMs: LESSON_LATE_MS,
      sliceEarlyMs: SLICE_EARLY_MS,
      sliceCorrectAfterMs: SLICE_CORRECT_AFTER_MS,
      sliceLateTailMs: SLICE_LATE_TAIL_MS,
    },
  });
}
