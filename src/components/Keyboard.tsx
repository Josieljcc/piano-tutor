import { isBlack, noteName } from "@/lib/notes";

const LOW = 48;
const HIGH = 72;

export function Keyboard({
  onNote,
  lit,
}: {
  onNote: (midi: number) => void;
  lit?: number | null;
}) {
  const whites: number[] = [];
  for (let midi = LOW; midi <= HIGH; midi += 1) {
    if (!isBlack(midi)) whites.push(midi);
  }
  return (
    <div className="keyboard" role="group" aria-label="On-screen keyboard">
      {whites.map((midi, index) => (
        <button
          key={midi}
          type="button"
          className={`key white${lit === midi ? " lit" : ""}`}
          style={{ left: `${index * 36}px` }}
          aria-label={noteName(midi)}
          onClick={() => onNote(midi)}
        >
          {midi === 60 ? "Middle C" : midi % 12 === 0 ? noteName(midi) : ""}
        </button>
      ))}
      {Array.from({ length: HIGH - LOW + 1 }, (_, i) => LOW + i)
        .filter(isBlack)
        .map((midi) => {
          const left = whites.filter((white) => white < midi).length;
          return (
            <button
              key={midi}
              type="button"
              className={`key black${lit === midi ? " lit" : ""}`}
              style={{ left: `${left * 36 - 10}px` }}
              aria-label={noteName(midi)}
              onClick={() => onNote(midi)}
            />
          );
        })}
    </div>
  );
}
