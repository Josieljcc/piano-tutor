export const BEAT_PX = 36;
export const COUNT_IN_BEATS = 4;
const LESSON_LEFT = 56;
const BAR_INSET = 18;
const RIGHT_PAD = 28;
const MIN_WIDTH = 280;
const TIME_SIG_WIDTH = 20;

export type StaffLayoutNote = {
  midi?: number;
  startBeat?: number;
  durBeat?: number;
};

export type StaffLayout = {
  timed: boolean;
  musicLeft: number;
  endBeat: number;
  width: number;
  beatX: (beat: number) => number;
  barX: (beat: number) => number;
};

export type StaffFrame = {
  height: number;
  trebleTop: number;
  bassTop: number;
  bassLabelY: number;
  barY1: number;
  barY2: number;
};

export function isTimedScore(notes: StaffLayoutNote[]): boolean {
  return notes.some((note) => note.startBeat != null);
}

export function noteGlyph(durBeat: number | undefined): {
  hollow: boolean;
  stem: boolean;
} {
  if (durBeat != null && durBeat >= 4) return { hollow: true, stem: false };
  if (durBeat != null && durBeat >= 2) return { hollow: true, stem: true };
  return { hollow: false, stem: true };
}

export function stemUp(step: number): boolean {
  return step < 4;
}

export function barBeats(endBeat: number): number[] {
  const beats: number[] = [];
  for (let beat = 0; beat <= endBeat; beat += 4) beats.push(beat);
  return beats;
}

export function staffFrame(clef: "treble" | "bass" | "grand"): StaffFrame {
  const trebleTop = 28;
  const bassTop = clef === "grand" ? 108 : 28;
  const top = clef === "bass" ? bassTop : trebleTop;
  const bottom = (clef === "grand" ? bassTop : top) + 48;
  return {
    height: clef === "grand" ? 180 : 120,
    trebleTop,
    bassTop,
    bassLabelY: clef === "grand" ? 102 : 22,
    barY1: top,
    barY2: bottom,
  };
}

export function staffLayout(input: { notes: StaffLayoutNote[] }): StaffLayout {
  const timed = isTimedScore(input.notes);
  const musicLeft = timed ? LESSON_LEFT + COUNT_IN_BEATS * BEAT_PX : LESSON_LEFT;
  const endBeat = Math.max(
    4,
    ...input.notes.map((note, index) => {
      const start = note.startBeat ?? index;
      return start + (note.durBeat ?? 1);
    }),
  );
  const beatX = (beat: number) => musicLeft + beat * BEAT_PX;
  return {
    timed,
    musicLeft,
    endBeat,
    width: Math.max(MIN_WIDTH, beatX(endBeat) + RIGHT_PAD),
    beatX,
    barX: (beat: number) => beatX(beat) - BAR_INSET,
  };
}

export function timeSigX(layout: StaffLayout): number {
  return layout.beatX(-1) - TIME_SIG_WIDTH - 8;
}
