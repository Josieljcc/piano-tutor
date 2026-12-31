import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { lessonById } from "@/server/content";
import { judgeLesson, type LessonAnswer } from "@/server/judge/judge";
import { passed, score } from "@/server/judge/rules";
import { completedMap, saveAttempt, saveLastAttempt } from "@/server/store";
import { lessonOpen } from "@/server/unlock";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const lesson = lessonById(id);
  if (!lesson) return NextResponse.json({ error: "Unknown lesson" }, { status: 404 });
  if (!lessonOpen(lesson, completedMap("lesson"))) {
    return NextResponse.json({ error: "Lesson locked" }, { status: 403 });
  }
  const answers = parseAnswers(await request.json());
  if (!answers) {
    return NextResponse.json({ error: "Invalid answers" }, { status: 400 });
  }
  const results = judgeLesson(lesson.steps, answers);
  const value = score(results);
  const ok = passed(results);
  saveAttempt(lesson.id, value, ok);
  saveLastAttempt({
    id: lesson.id,
    kind: "lesson",
    results,
    score: value,
    passed: ok,
    expected: lesson.steps,
  });
  revalidatePath("/");
  return NextResponse.json({ results, score: value, passed: ok });
}

function parseAnswers(body: unknown): LessonAnswer[] | null {
  if (!body || typeof body !== "object" || !("answers" in body)) return null;
  const answers = (body as { answers: unknown }).answers;
  if (!Array.isArray(answers)) return null;
  const out: LessonAnswer[] = [];
  for (const item of answers) {
    if (!item || typeof item !== "object") return null;
    const row = item as { kind?: unknown; midi?: unknown; elapsedMs?: unknown };
    if (typeof row.elapsedMs !== "number") return null;
    if (row.kind === "timeout") {
      out.push({ kind: "timeout", elapsedMs: row.elapsedMs });
      continue;
    }
    if (row.kind === "note" && typeof row.midi === "number") {
      out.push({ kind: "note", midi: row.midi, elapsedMs: row.elapsedMs });
      continue;
    }
    return null;
  }
  return out;
}
