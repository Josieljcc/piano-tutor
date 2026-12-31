import type { Status } from "../server/judge/rules";
import {
  judgeSliceMatch,
  sliceBeatToMs,
  sliceClusters,
  sliceWindowClosed,
  type SliceEvent,
  type SliceNote,
} from "../server/judge/judge";

export function keyClass(input: {
  midi: number;
  held: number[];
  lit?: number | null;
  judged?: Status | null;
}): string {
  const parts = ["key"];
  if (input.held.includes(input.midi)) parts.push("held");
  if (input.lit === input.midi) parts.push("lit");
  if (input.judged) parts.push(input.judged);
  return parts.join(" ");
}

export function staffInk(input: {
  current: boolean;
  status?: Status | null;
}): string {
  if (input.current) return "#7dd3a7";
  if (input.status === "wrong") return "#e07a7a";
  if (input.status === "late") return "#d3b07d";
  if (input.status === "correct") return "#7dd3a7";
  return "currentColor";
}

export function sliceStaffStatuses(input: {
  notes: SliceNote[];
  results: Status[];
  events: SliceEvent[];
  playheadBeat: number | null;
  tempoBpm: number;
  running: boolean;
}): (Status | null)[] {
  const { notes, results, events, playheadBeat, tempoBpm, running } = input;
  if (results.length === 0) return notes.map(() => null);
  if (!running || playheadBeat == null) {
    return notes.map((_, index) => results[index] ?? null);
  }
  const match = judgeSliceMatch(notes, events, tempoBpm);
  const clusters = sliceClusters(notes, tempoBpm);
  const nowMs = sliceBeatToMs(playheadBeat, tempoBpm);
  return notes.map((_, index) => {
    const status = results[index] ?? null;
    if (status == null || status !== "late") return status;
    if (match.assigned.includes(index)) return "late";
    const cluster = clusters.find((item) =>
      item.notes.some((entry) => entry.index === index),
    );
    if (!cluster) return status;
    return sliceWindowClosed(nowMs, cluster) ? "late" : null;
  });
}

export function sliceJudgedKeys(input: {
  notes: SliceNote[];
  events: SliceEvent[];
  tempoBpm: number;
}): { midi: number; status: Status }[] {
  const { notes, events, tempoBpm } = input;
  if (events.length === 0) return [];
  const match = judgeSliceMatch(notes, events, tempoBpm);
  const judged: { midi: number; status: Status }[] = [];
  events.forEach((event, index) => {
    const status = match.events[index];
    if (!status) return;
    const existing = judged.find((item) => item.midi === event.midi);
    if (existing) existing.status = status;
    else judged.push({ midi: event.midi, status });
  });
  return judged;
}
