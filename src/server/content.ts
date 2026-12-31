export type Hand = "rh" | "lh";

export type Lesson = {
  id: string;
  title: string;
  clef: "treble" | "bass";
  order: number;
  prereq: string | null;
  showName: boolean;
  showGuide: boolean;
  intro: string;
  steps: number[];
};

export type ScoreNote = {
  midi: number;
  startBeat: number;
  durBeat: number;
  hand: Hand;
  measure: number;
};

export type Slice = {
  id: string;
  title: string;
  hand: Hand | "both";
  tempoBpm: number;
  requiresLesson: string | null;
  requiresSlices: string[];
  notes: ScoreNote[];
};

export const LESSONS: Lesson[] = [
  {
    id: "middle-c",
    title: "Middle C",
    clef: "treble",
    order: 1,
    prereq: null,
    showName: true,
    showGuide: true,
    intro:
      "Middle C is the landmark: the ledger line between the staves. Look, name it, and play it.",
    steps: [60, 60, 60, 60],
  },
  {
    id: "d4-e4",
    title: "D4 and E4",
    clef: "treble",
    order: 2,
    prereq: "middle-c",
    showName: true,
    showGuide: true,
    intro: "From Middle C the music steps up: line, space, line. D4 is the space. E4 is the first line.",
    steps: [62, 64, 62, 60],
  },
  {
    id: "f4-g4",
    title: "F4 and G4",
    clef: "treble",
    order: 3,
    prereq: "d4-e4",
    showName: true,
    showGuide: false,
    intro: "F4 is the first space. G4 is the second line, the line the treble clef wraps.",
    steps: [65, 67, 65, 64],
  },
  {
    id: "treble-clef",
    title: "Treble clef",
    clef: "treble",
    order: 4,
    prereq: "f4-g4",
    showName: false,
    showGuide: false,
    intro: "Now only the staff. Read each note from the one before: same, step, or leap.",
    steps: [64, 67, 60, 65, 62, 67, 64, 60],
  },
  {
    id: "bass-clef",
    title: "Bass clef",
    clef: "bass",
    order: 5,
    prereq: "treble-clef",
    showName: true,
    showGuide: true,
    intro: "Bass clef is the left hand. Two notes are enough for this piece: C3 and G3.",
    steps: [48, 55, 48, 55],
  },
];

const MELODY: { midi: number; durBeat: number }[] = [
  { midi: 64, durBeat: 1 },
  { midi: 64, durBeat: 1 },
  { midi: 65, durBeat: 1 },
  { midi: 67, durBeat: 1 },
  { midi: 67, durBeat: 1 },
  { midi: 65, durBeat: 1 },
  { midi: 64, durBeat: 1 },
  { midi: 62, durBeat: 1 },
  { midi: 60, durBeat: 1 },
  { midi: 60, durBeat: 1 },
  { midi: 62, durBeat: 1 },
  { midi: 64, durBeat: 1 },
  { midi: 64, durBeat: 1 },
  { midi: 62, durBeat: 1 },
  { midi: 62, durBeat: 2 },
  { midi: 64, durBeat: 1 },
  { midi: 64, durBeat: 1 },
  { midi: 65, durBeat: 1 },
  { midi: 67, durBeat: 1 },
  { midi: 67, durBeat: 1 },
  { midi: 65, durBeat: 1 },
  { midi: 64, durBeat: 1 },
  { midi: 62, durBeat: 1 },
  { midi: 60, durBeat: 1 },
  { midi: 60, durBeat: 1 },
  { midi: 62, durBeat: 1 },
  { midi: 64, durBeat: 1 },
  { midi: 62, durBeat: 1 },
  { midi: 60, durBeat: 1 },
  { midi: 60, durBeat: 2 },
];
const BASS = [48, 55, 48, 55, 48, 55, 48, 48];

export function odeScore(): ScoreNote[] {
  const notes: ScoreNote[] = [];
  let beat = 0;
  for (const item of MELODY) {
    notes.push({
      midi: item.midi,
      startBeat: beat,
      durBeat: item.durBeat,
      hand: "rh",
      measure: Math.floor(beat / 4),
    });
    beat += item.durBeat;
  }
  for (let i = 0; i < BASS.length; i += 1) {
    notes.push({
      midi: BASS[i],
      startBeat: i * 4,
      durBeat: 4,
      hand: "lh",
      measure: i,
    });
  }
  return notes;
}

function sliceNotes(
  hand: Hand | "both",
  fromMeasure: number,
  toMeasure: number,
): ScoreNote[] {
  const origin = fromMeasure * 4;
  return odeScore()
    .filter((note) => {
      if (note.measure < fromMeasure || note.measure > toMeasure) return false;
      return hand === "both" || note.hand === hand;
    })
    .map((note) => ({
      ...note,
      startBeat: note.startBeat - origin,
      measure: note.measure - fromMeasure,
    }));
}

function phraseSlice(
  hand: Hand | "both",
  phrase: number,
): Slice {
  const prefix = hand === "rh" ? "rh" : hand === "lh" ? "lh" : "ht";
  const titleHand =
    hand === "rh" ? "Right hand" : hand === "lh" ? "Left hand" : "Hands together";
  const requiresSlices: string[] = [];
  if (hand === "rh" && phrase > 1) requiresSlices.push(`ode-ht-${phrase - 1}`);
  if (hand === "lh") {
    requiresSlices.push(`ode-rh-${phrase}`);
    if (phrase > 1) requiresSlices.push(`ode-ht-${phrase - 1}`);
  }
  if (hand === "both") {
    requiresSlices.push(`ode-rh-${phrase}`, `ode-lh-${phrase}`);
    if (phrase > 1) requiresSlices.push(`ode-ht-${phrase - 1}`);
  }
  const from = (phrase - 1) * 2;
  return {
    id: `ode-${prefix}-${phrase}`,
    title: `${titleHand} · phrase ${phrase}`,
    hand,
    tempoBpm: hand === "both" ? 52 : 60,
    requiresLesson: hand === "rh" ? "treble-clef" : hand === "lh" ? "bass-clef" : null,
    requiresSlices,
    notes: sliceNotes(hand, from, from + 1),
  };
}

export const SLICES: Slice[] = [
  ...[1, 2, 3, 4].map((phrase) => phraseSlice("rh", phrase)),
  ...[1, 2, 3, 4].map((phrase) => phraseSlice("lh", phrase)),
  ...[1, 2, 3, 4].map((phrase) => phraseSlice("both", phrase)),
  {
    id: "ode-full",
    title: "Hands together · full score",
    hand: "both",
    tempoBpm: 52,
    requiresLesson: null,
    requiresSlices: ["ode-ht-4"],
    notes: odeScore(),
  },
];

export function lessonById(id: string): Lesson | undefined {
  return LESSONS.find((lesson) => lesson.id === id);
}

export function sliceById(id: string): Slice | undefined {
  return SLICES.find((slice) => slice.id === id);
}

export function sliceBarCount(slice: Slice): number {
  return Math.max(...slice.notes.map((note) => note.measure)) + 1;
}

export function rangedSlice(
  slice: Slice,
  fromBar?: number,
  toBar?: number,
): Slice | null {
  if (fromBar == null && toBar == null) return slice;
  const from = fromBar ?? 1;
  const to = toBar ?? from;
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from) {
    return null;
  }
  if (to > sliceBarCount(slice)) return null;
  const origin = (from - 1) * 4;
  const notes = slice.notes
    .filter((note) => note.measure + 1 >= from && note.measure + 1 <= to)
    .map((note) => ({
      ...note,
      startBeat: note.startBeat - origin,
      measure: note.measure - (from - 1),
    }));
  if (notes.length === 0) return null;
  return { ...slice, notes };
}
