import type { ProposedTask } from "@/server/tutor/schema";

export function taskHref(
  task: ProposedTask,
  attemptId: string | null,
): string | null {
  if (task.kind === "pitch_drill") return `/drill/${task.midi}`;
  if (task.kind === "bar_loop") {
    return `/slice/${task.sliceId}?fromBar=${task.fromBar}&toBar=${task.toBar}`;
  }
  if (task.kind === "slow_tempo") {
    if (!attemptId || !attemptId.startsWith("ode-")) return null;
    return `/slice/${attemptId}?tempo=${task.tempoBpm}`;
  }
  const phrase = attemptId?.match(/^ode-(?:rh|lh|ht)-(\d)$/)?.[1];
  if (!phrase) return null;
  const prefix = task.hand === "lh" ? "lh" : task.hand === "both" ? "ht" : "rh";
  return `/slice/ode-${prefix}-${phrase}`;
}

export function withRestart(href: string, restart: number): string {
  return `${href}${href.includes("?") ? "&" : "?"}restart=${restart}`;
}
