import { notFound } from "next/navigation";
import { LessonClient } from "@/components/LessonClient";
import { lessonById } from "@/server/content";
import { completedMap } from "@/server/store";
import { lessonOpen } from "@/server/unlock";

export const dynamic = "force-dynamic";

export default async function LessonPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ restart?: string }>;
}) {
  const { id } = await params;
  const { restart } = await searchParams;
  const lesson = lessonById(id);
  if (!lesson || !lessonOpen(lesson, completedMap("lesson"))) notFound();
  return <LessonClient key={`${lesson.id}:${restart ?? ""}`} lesson={lesson} />;
}
