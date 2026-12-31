import { notFound } from "next/navigation";
import { LessonClient } from "@/components/LessonClient";
import { noteName } from "@/lib/notes";
import type { Lesson } from "@/server/content";

export const dynamic = "force-dynamic";

export default async function DrillPage({
  params,
  searchParams,
}: {
  params: Promise<{ midi: string }>;
  searchParams: Promise<{ restart?: string }>;
}) {
  const midi = Number((await params).midi);
  const { restart } = await searchParams;
  if (!Number.isInteger(midi) || midi < 48 || midi > 72) notFound();
  const lesson: Lesson = {
    id: `drill-${midi}`,
    title: `Isolate ${noteName(midi)}`,
    clef: midi < 60 ? "bass" : "treble",
    order: 0,
    prereq: null,
    showName: true,
    showGuide: true,
    intro: `Play ${noteName(midi)} four times.`,
    steps: [midi, midi, midi, midi],
  };
  return (
    <LessonClient
      key={`${lesson.id}:${restart ?? ""}`}
      lesson={lesson}
      persist={false}
    />
  );
}
