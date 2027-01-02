import { notFound } from "next/navigation";
import { SliceClient } from "@/components/SliceClient";
import { rangedSlice, sliceById } from "@/server/content";
import { completedMap } from "@/server/store";
import { sliceOpen } from "@/server/unlock";

export const dynamic = "force-dynamic";

export default async function SlicePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    tempo?: string;
    fromBar?: string;
    toBar?: string;
    restart?: string;
  }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const slice = sliceById(id);
  if (!slice || !sliceOpen(slice, completedMap("lesson"), completedMap("slice"))) {
    notFound();
  }
  const fromBar = query.fromBar == null ? undefined : Number(query.fromBar);
  const toBar = query.toBar == null ? undefined : Number(query.toBar);
  const ranged = rangedSlice(slice, fromBar, toBar);
  if (!ranged) notFound();
  const tempo = Number(query.tempo);
  const queryTempo = Number.isFinite(tempo) ? tempo : undefined;
  return (
    <SliceClient
      key={`${id}:${queryTempo ?? ""}:${fromBar ?? ""}:${toBar ?? ""}:${query.restart ?? ""}`}
      slice={ranged}
      initialTempo={queryTempo}
      fromBar={fromBar}
      toBar={toBar}
    />
  );
}
