import { completedMap } from "../store";
import { readTutorAttempt } from "./judged";
import type { TutorReply } from "./schema";
import { allowedTasks } from "./tasks";

export type { TutorReply };

export function mockTutorReply(): TutorReply {
  const read = readTutorAttempt();
  if (read.state === "missing") {
    return {
      available: true,
      speech: "Play a lesson or a slice first. I will talk after the phrase.",
      task: null,
      attemptId: null,
    };
  }
  if (read.state === "unreadable") {
    return {
      available: true,
      speech: "Play the phrase again when you are ready.",
      task: null,
      attemptId: read.id,
    };
  }
  const attempt = read.attempt;
  const weak = attempt.notes.filter((note) => note.status !== "correct");
  const task =
    allowedTasks(attempt, completedMap("lesson"), completedMap("slice"))[0] ??
    null;
  if (attempt.passed) {
    return {
      available: true,
      speech: `That phrase passed at ${Math.round(attempt.score * 100)} percent. What felt easiest in that phrase?`,
      task,
      attemptId: attempt.id,
    };
  }
  const names = weak.map((item) => item.name).join(", ") || "a few notes";
  return {
    available: true,
    speech: `The judge marked ${names}. ${weak.some((item) => item.status === "late") ? "Which of those notes felt late?" : "Which of those notes felt wrong?"} Try the proposed drill, then play the phrase again.`,
    task,
    attemptId: attempt.id,
  };
}
