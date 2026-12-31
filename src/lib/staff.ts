export const BEAT_PX = 36;
export const COUNT_IN_BEATS = 4;
const LESSON_LEFT = 56;
const BAR_INSET = 18;
const RIGHT_PAD = 28;
const MIN_WIDTH = 280;

export type StaffLayoutNote = {
  startBeat?: number;
  durBeat?: number;
};

export type StaffLayout = {
  musicLeft: number;
  endBeat: number;
  width: number;
  beatX: (beat: number) => number;
  barX: (beat: number) => number;
};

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

export function staffLayout(input: {
  notes: StaffLayoutNote[];
  countIn: boolean;
}): StaffLayout {
  const musicLeft = input.countIn
    ? LESSON_LEFT + COUNT_IN_BEATS * BEAT_PX
    : LESSON_LEFT;
  const endBeat = Math.max(
    4,
    ...input.notes.map((note, index) => {
      const start = note.startBeat ?? index;
      return start + (note.durBeat ?? 1);
    }),
  );
  const beatX = (beat: number) => musicLeft + beat * BEAT_PX;
  return {
    musicLeft,
    endBeat,
    width: Math.max(MIN_WIDTH, beatX(endBeat) + RIGHT_PAD),
    beatX,
    barX: (beat: number) => beatX(beat) - BAR_INSET,
  };
}

export function playheadX(layout: StaffLayout, beat: number): number {
  return layout.beatX(beat);
}
