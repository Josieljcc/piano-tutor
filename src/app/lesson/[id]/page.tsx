import { notFound } from "next/navigation";
import { LessonClient } from "@/components/LessonClient";
import { lessonById } from "@/server/content";
import { completedMap } from "@/server/store";
import { lessonOpen } from "@/server/unlock";

export const dynamic = "force-dynamic";

export default async function LessonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const lesson = lessonById(id);
  if (!lesson || !lessonOpen(lesson, completedMap("lesson"))) notFound();
  return <LessonClient key={lesson.id} lesson={lesson} />;
}
