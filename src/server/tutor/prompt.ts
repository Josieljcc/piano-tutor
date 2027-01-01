import { lessonById, sliceById } from "../content";
import { noteName } from "../../lib/notes";
import type { LastAttempt } from "../store";
import type { ProposedTask } from "./schema";
import { getLastAttempt, getProgress, listAllowedTasks } from "./tools";

export type TutorBriefAttempt = {
  id: string;
  kind: "lesson" | "slice";
  title: string;
  results: string[];
  score: number;
  passed: boolean;
  expected: number[];
};

export function tutorSystemPrompt(): string {
  return [
    "You are a calm piano tutor. Speak English after the phrase.",
    "The code already judged every note. Never mark a note correct, wrong, or late yourself.",
    "The player already saw Correct, Wrong, and Late on the screen. Do not repeat the raw mark list.",
    "Do not invent theory, fingering, or notes that are not in the facts.",
    "Use only the facts and the tool results.",
    "If allowed tasks are listed, call propose_task with one of those tasks first.",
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
    "If allowed tasks are listed, call propose_task with one of those tasks.",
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
  const notes = input.attempt.expected.map((midi, index) => {
    const status = input.attempt?.results[index] ?? "late";
    return `${index + 1}. ${noteName(midi)}: ${status}`;
  });
  const missed = input.attempt.expected
    .map((midi, index) => ({
      name: noteName(midi),
      status: input.attempt?.results[index] ?? "late",
    }))
    .filter((item) => item.status !== "correct")
    .map((item) => `${item.name} ${item.status}`);
  const tasks =
    input.tasks.length === 0
      ? "none"
      : input.tasks.map((task) => JSON.stringify(task)).join("\n");
  return [
    `${input.attempt.title} ${input.attempt.kind}`,
    `Passed: ${input.attempt.passed ? "yes" : "no"}`,
    `Score: ${Math.round(input.attempt.score * 100)} percent on time`,
    "Notes:",
    ...notes,
    `Missed: ${missed.length === 0 ? "none" : missed.join("; ")}`,
    `Next open work: ${input.nextOpen ?? "none"}`,
    `Allowed tasks: ${tasks}`,
    "Copy one allowed task object into propose_task, including every field.",
  ].join("\n");
}

export function currentTutorBrief(): string {
  const attempt = getLastAttempt();
  return tutorFactBrief({
    attempt: attempt ? withTitle(attempt) : null,
    nextOpen: nextOpenTitle(),
    tasks: listAllowedTasks(),
  });
}

function withTitle(attempt: LastAttempt): TutorBriefAttempt {
  const title =
    attempt.kind === "lesson"
      ? (lessonById(attempt.id)?.title ?? attempt.id)
      : (sliceById(attempt.id)?.title ?? attempt.id);
  return { ...attempt, title };
}

function nextOpenTitle(): string | null {
  const progress = getProgress();
  const lesson = progress.lessons.find((item) => item.open && !item.passed);
  if (lesson) return lesson.title;
  const slice = progress.slices.find((item) => item.open && !item.passed);
  return slice?.title ?? null;
}

