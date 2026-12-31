import { notFound } from "next/navigation";
import { SliceClient } from "@/components/SliceClient";
import { sliceById } from "@/server/content";
import { completedMap } from "@/server/store";
import { sliceOpen } from "@/server/unlock";

export const dynamic = "force-dynamic";

export default async function SlicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const slice = sliceById(id);
  if (!slice || !sliceOpen(slice, completedMap("lesson"), completedMap("slice"))) {
    notFound();
  }
  return <SliceClient slice={slice} />;
}
