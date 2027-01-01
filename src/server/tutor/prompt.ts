import { noteName } from "../../lib/notes";
import type { Status } from "../judge/rules";
import type { ProposedTask } from "./schema";

export type TutorBriefAttempt = {
  kind: "lesson" | "slice";
  title: string;
  results: Status[];
  score: number;
  passed: boolean;
  expected: number[];
  fromBar?: number;
  toBar?: number;
  tempoBpm?: number;
};

export function tutorSystemPrompt(): string {
  return [
    "You are a calm piano tutor. Speak English after the phrase.",
    "The code already judged every note. Never mark a note correct, wrong, or late yourself.",
    "The player already saw Correct, Wrong, and Late on the screen. Do not repeat the raw mark list.",
    "Do not invent theory, fingering, or notes that are not in the facts.",
    "Use only the facts and the tool results.",
    "If allowed tasks are listed, call propose_task with one of those tasks. Speech may come with or without extra tool calls.",
    "Then speak two short sentences to the player.",
    "Name the missed notes with scientific pitch and whether each was wrong or late.",
    "Ask one useful question about playing those notes, or tell the player to open the proposed task.",
    "Do not ask which notes were wrong. Do not talk to the system.",
  ].join(" ");
}

export function tutorSpeakNow(): string {
  return [
    "Speak now in two short sentences to the player.",
    "Name the missed notes from the facts.",
    "If allowed tasks are listed, call propose_task with one of those tasks if you have not already.",
    "Do not ask about fingering. Do not ask which notes were wrong.",
  ].join(" ");
}

export function tutorFactBrief(input: {
  attempt: TutorBriefAttempt | null;
  nextOpen: string | null;
  tasks: ProposedTask[];
}): string {
  if (!input.attempt) {
    return "No judged attempt is saved yet. Ask the player to finish a lesson or slice.";
  }
  const attempt = input.attempt;
  const notes = attempt.expected.map((midi, index) => {
    const status = attempt.results[index];
    return `${index + 1}. ${noteName(midi)}: ${status}`;
  });
  const missed = attempt.expected
    .flatMap((midi, index) => {
      const status = attempt.results[index];
      if (status == null || status === "correct") return [];
      return [`${noteName(midi)} ${status}`];
    })
    .join("; ");
  const tasks =
    input.tasks.length === 0
      ? "none"
      : input.tasks.map((task) => JSON.stringify(task)).join("\n");
  const lines = [
    `${attempt.title} ${attempt.kind}`,
    `Passed: ${attempt.passed ? "yes" : "no"}`,
    `Score: ${Math.round(attempt.score * 100)} percent on time`,
  ];
  if (attempt.fromBar != null && attempt.toBar != null) {
    lines.push(`Bars: ${attempt.fromBar}-${attempt.toBar}`);
  }
  if (attempt.tempoBpm != null) {
    lines.push(`Tempo: ${attempt.tempoBpm} BPM`);
  }
  lines.push(
    "Notes:",
    ...notes,
    `Missed: ${missed.length === 0 ? "none" : missed}`,
    `Next open work: ${input.nextOpen ?? "none"}`,
    `Allowed tasks: ${tasks}`,
    "Copy one allowed task object into propose_task, including every field.",
  );
  return lines.join("\n");
}
