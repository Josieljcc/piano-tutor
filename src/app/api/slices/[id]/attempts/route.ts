import { NextResponse } from "next/server";
import { sliceById } from "@/server/content";
import { judgeSlice, type SliceEvent } from "@/server/judge/judge";
import { passed, score } from "@/server/judge/rules";
import { completedMap, saveAttempt } from "@/server/store";
import { sliceOpen } from "@/server/unlock";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const slice = sliceById(id);
  if (!slice) return NextResponse.json({ error: "Unknown slice" }, { status: 404 });
  if (!sliceOpen(slice, completedMap("lesson"), completedMap("slice"))) {
    return NextResponse.json({ error: "Slice locked" }, { status: 403 });
  }
  const parsed = parseAttempt(await request.json());
  if (!parsed) {
    return NextResponse.json({ error: "Invalid attempt" }, { status: 400 });
  }
  const tempo = Math.min(140, Math.max(32, parsed.tempoBpm ?? slice.tempoBpm));
  const results = judgeSlice(
    slice.notes.map((note) => ({ midi: note.midi, startBeat: note.startBeat })),
    parsed.events,
    tempo,
  );
  const value = score(results);
  const ok = passed(results);
  saveAttempt(slice.id, value, ok);
  return NextResponse.json({ results, score: value, passed: ok, tempoBpm: tempo });
}

function parseAttempt(
  body: unknown,
): { events: SliceEvent[]; tempoBpm?: number } | null {
  if (!body || typeof body !== "object") return null;
  const row = body as { events?: unknown; tempoBpm?: unknown };
  if (!Array.isArray(row.events)) return null;
  if (row.tempoBpm != null && typeof row.tempoBpm !== "number") return null;
  const events: SliceEvent[] = [];
  for (const item of row.events) {
    if (!item || typeof item !== "object") return null;
    const event = item as { midi?: unknown; atMs?: unknown };
    if (typeof event.midi !== "number" || typeof event.atMs !== "number") {
      return null;
    }
    events.push({ midi: event.midi, atMs: event.atMs });
  }
  return {
    events,
    tempoBpm: typeof row.tempoBpm === "number" ? row.tempoBpm : undefined,
  };
}
