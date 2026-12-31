import type { Status } from "../server/judge/rules";
import type { SliceEvent, SliceMatch } from "../server/judge/judge";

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
  if (input.status === "wrong") return "#e07a7a";
  if (input.status === "late") return "#d3b07d";
  if (input.current || input.status === "correct") return "#7dd3a7";
  return "currentColor";
}

export function sliceStaffStatuses(input: {
  match: SliceMatch | null;
  playheadBeat: number | null;
  tempoBpm: number;
  running: boolean;
}): (Status | null)[] {
  const { match, playheadBeat, tempoBpm, running } = input;
  if (!match) return [];
  if (!running || playheadBeat == null) return match.notes;
  const nowMs = Math.round((playheadBeat * 60000) / tempoBpm);
  return match.notes.map((status, index) => {
    if (status !== "late") return status;
    if (match.assigned.includes(index)) return "late";
    const closed = match.inclusive[index]
      ? nowMs > match.closeMs[index]
      : nowMs >= match.closeMs[index];
    return closed ? "late" : null;
  });
}

export function sliceJudgedKeys(input: {
  match: SliceMatch | null;
  events: SliceEvent[];
}): { midi: number; status: Status }[] {
  const { match, events } = input;
  if (!match || events.length === 0) return [];
  const judged: { midi: number; status: Status }[] = [];
  events.forEach((event, index) => {
    const status = match.events[index];
    if (!status) return;
    const assigned = match.assigned[index] != null;
    const existing = judged.find((item) => item.midi === event.midi);
    if (!existing) {
      judged.push({ midi: event.midi, status });
      return;
    }
    if (assigned) existing.status = status;
  });
  return judged;
}
