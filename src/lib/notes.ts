const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export function noteName(midi: number): string {
  if (midi === 60) return "Middle C";
  const name = NAMES[((midi % 12) + 12) % 12] ?? "Note";
  const octave = Math.floor(midi / 12) - 1;
  return `${name}${octave}`;
}

export function keyFace(midi: number): string {
  if (((midi % 12) + 12) % 12 !== 0) return "";
  return `C${Math.floor(midi / 12) - 1}`;
}

export function statusWord(status: "correct" | "wrong" | "late"): string {
  if (status === "correct") return "Correct";
  if (status === "wrong") return "Wrong";
  return "Late";
}

const DIATONIC = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const ALTER = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];

export function staffPos(
  midi: number,
  clef: "treble" | "bass",
): { step: number; alter: number } {
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const step = octave * 7 + DIATONIC[pc];
  const bottom = clef === "treble" ? 30 : 18;
  return { step: step - bottom, alter: ALTER[pc] };
}

export function isBlack(midi: number): boolean {
  return [1, 3, 6, 8, 10].includes(((midi % 12) + 12) % 12);
}
