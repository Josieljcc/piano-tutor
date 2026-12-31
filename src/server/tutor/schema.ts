export type TutorReply = {
  available: boolean;
  speech: string;
  task: ProposedTask | null;
  attemptId: string | null;
};

export type ProposedTask =
  | { kind: "pitch_drill"; midi: number }
  | { kind: "bar_loop"; sliceId: string; fromBar: number; toBar: number }
  | { kind: "change_hand"; hand: "rh" | "lh" | "both" }
  | { kind: "slow_tempo"; tempoBpm: number };

const HANDS = new Set(["rh", "lh", "both"]);

export function parseProposedTask(value: unknown): ProposedTask | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (row.kind === "pitch_drill" && isMidi(row.midi)) {
    return { kind: "pitch_drill", midi: row.midi };
  }
  if (
    row.kind === "bar_loop" &&
    typeof row.sliceId === "string" &&
    isBar(row.fromBar) &&
    isBar(row.toBar) &&
    row.fromBar <= row.toBar
  ) {
    return {
      kind: "bar_loop",
      sliceId: row.sliceId,
      fromBar: row.fromBar,
      toBar: row.toBar,
    };
  }
  if (row.kind === "change_hand" && typeof row.hand === "string" && HANDS.has(row.hand)) {
    return { kind: "change_hand", hand: row.hand as "rh" | "lh" | "both" };
  }
  if (
    row.kind === "slow_tempo" &&
    typeof row.tempoBpm === "number" &&
    row.tempoBpm >= 32 &&
    row.tempoBpm <= 140
  ) {
    return { kind: "slow_tempo", tempoBpm: Math.round(row.tempoBpm) };
  }
  return null;
}

function isMidi(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 48 && value <= 72;
}

function isBar(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 8;
}
