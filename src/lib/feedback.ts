import type { Status } from "../server/judge/rules";
import {
  sliceStaffStatuses as paintSliceStaff,
  type SliceMatch,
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
  if (input.status === "wrong") return "#e07a7a";
  if (input.status === "late") return "#d3b07d";
  if (input.current || input.status === "correct") return "#7dd3a7";
  return "currentColor";
}

export function sliceStaffStatuses(input: {
  notes: SliceNote[];
  match: SliceMatch | null;
  playheadBeat: number | null;
  tempoBpm: number;
  running: boolean;
}): (Status | null)[] {
  if (!input.match) return [];
  return paintSliceStaff(
    input.notes,
    input.match,
    input.playheadBeat,
    input.tempoBpm,
    input.running,
  );
}

export function sliceJudgedKeys(
  match: SliceMatch | null,
): { midi: number; status: Status }[] {
  if (!match) return [];
  const judged: { midi: number; status: Status }[] = [];
  for (const attack of match.attacks) {
    if (!attack.status) continue;
    const existing = judged.find((item) => item.midi === attack.midi);
    if (!existing) {
      judged.push({ midi: attack.midi, status: attack.status });
      continue;
    }
    if (attack.assigned != null) existing.status = attack.status;
  }
  return judged;
}
