import { useRef } from "react";
import { keyClass } from "@/lib/feedback";
import { isBlack, keyFace, noteName } from "@/lib/notes";
import type { Status } from "@/server/judge/rules";

const LOW = 48;
const HIGH = 72;

export function Keyboard({
  onNote,
  onRelease,
  lit,
  held = [],
  judged = [],
}: {
  onNote: (midi: number) => void;
  onRelease?: (midi: number) => void;
  lit?: number | null;
  held?: number[];
  judged?: { midi: number; status: Status }[];
}) {
  const whites: number[] = [];
  for (let midi = LOW; midi <= HIGH; midi += 1) {
    if (!isBlack(midi)) whites.push(midi);
  }
  return (
    <div className="keyboard" role="group" aria-label="On-screen keyboard">
      {whites.map((midi, index) => (
        <Key
          key={midi}
          midi={midi}
          face={keyFace(midi)}
          className="white"
          left={`calc(${index} * var(--white-key))`}
          held={held}
          lit={lit}
          judged={judged}
          onNote={onNote}
          onRelease={onRelease}
        />
      ))}
      {Array.from({ length: HIGH - LOW + 1 }, (_, i) => LOW + i)
        .filter(isBlack)
        .map((midi) => {
          const left = whites.filter((white) => white < midi).length;
          return (
            <Key
              key={midi}
              midi={midi}
              className="black"
              left={`calc(${left} * var(--white-key) - var(--black-key) / 2)`}
              held={held}
              lit={lit}
              judged={judged}
              onNote={onNote}
              onRelease={onRelease}
            />
          );
        })}
    </div>
  );
}

function Key({
  midi,
  face,
  className,
  left,
  held,
  lit,
  judged,
  onNote,
  onRelease,
}: {
  midi: number;
  face?: string;
  className: "white" | "black";
  left: string;
  held: number[];
  lit?: number | null;
  judged: { midi: number; status: Status }[];
  onNote: (midi: number) => void;
  onRelease?: (midi: number) => void;
}) {
  const status = judged.find((item) => item.midi === midi)?.status ?? null;
  const pressed = useRef(false);
  function release() {
    if (!pressed.current) return;
    pressed.current = false;
    onRelease?.(midi);
  }
  return (
    <button
      type="button"
      className={`${keyClass({ midi, held, lit, judged: status })} ${className}`}
      style={{ left }}
      aria-label={noteName(midi)}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        pressed.current = true;
        onNote(midi);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onClick={(event) => {
        if (event.detail !== 0) return;
        onNote(midi);
        onRelease?.(midi);
      }}
    >
      {face}
    </button>
  );
}
