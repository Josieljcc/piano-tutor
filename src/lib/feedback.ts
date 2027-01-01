import type { Status } from "../server/judge/rules";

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
