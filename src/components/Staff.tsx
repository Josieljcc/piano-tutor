import { staffPos } from "@/lib/notes";
import {
  barBeats,
  noteGlyph,
  playheadX,
  staffLayout,
  stemUp,
} from "@/lib/staff";

type StaffNote = {
  midi: number;
  hand?: "rh" | "lh";
  startBeat?: number;
  durBeat?: number;
};

export function Staff({
  notes,
  clef,
  currentMidi,
  playheadBeat,
}: {
  notes: StaffNote[];
  clef: "treble" | "bass" | "grand";
  currentMidi?: number;
  playheadBeat?: number | null;
}) {
  const countIn = playheadBeat !== undefined;
  const layout = staffLayout({ notes, countIn });
  const height = clef === "grand" ? 180 : 120;
  const trebleTop = 28;
  const bassTop = clef === "grand" ? 108 : 28;
  return (
    <svg
      className="staff"
      viewBox={`0 0 ${layout.width} ${height}`}
      role="img"
      aria-label="Staff"
    >
      {clef !== "bass" ? (
        <>
          <text x="18" y="22" fontSize="12">
            Treble
          </text>
          <StaffLines y={trebleTop} />
        </>
      ) : null}
      {clef !== "treble" ? (
        <>
          <text x="18" y={clef === "grand" ? 102 : 22} fontSize="12">
            Bass
          </text>
          <StaffLines y={bassTop} />
        </>
      ) : null}
      {countIn ? (
        <text x={layout.barX(0) - 22} y="22" fontSize="12">
          4/4
        </text>
      ) : null}
      {notes.some((note) => note.startBeat != null)
        ? barBeats(layout.endBeat).map((beat) => (
            <line
              key={`bar-${beat}`}
              x1={layout.barX(beat)}
              x2={layout.barX(beat)}
              y1={clef === "bass" ? bassTop : trebleTop}
              y2={
                clef === "grand"
                  ? bassTop + 48
                  : (clef === "bass" ? bassTop : trebleTop) + 48
              }
              stroke="currentColor"
            />
          ))
        : null}
      {playheadBeat != null ? (
        <line
          x1={playheadX(layout, playheadBeat)}
          x2={playheadX(layout, playheadBeat)}
          y1={16}
          y2={height - 12}
          stroke="#1f7a4d"
        />
      ) : null}
      {notes.map((note, index) => {
        const useClef =
          clef === "grand" ? (note.hand === "lh" ? "bass" : "treble") : clef;
        const pos = staffPos(note.midi, useClef);
        const base = useClef === "bass" && clef === "grand" ? 108 : 28;
        const y = base + 48 - pos.step * 6;
        const x = layout.beatX(note.startBeat ?? index);
        const glyph = noteGlyph(note.durBeat);
        const up = stemUp(pos.step);
        const lit = note.midi === currentMidi;
        const ink = lit ? "#7dd3a7" : "currentColor";
        return (
          <g key={`${note.midi}-${index}`}>
            {ledgerSteps(pos.step).map((step) => {
              const ledgerY = base + 48 - step * 6;
              return (
                <line
                  key={step}
                  x1={x - 10}
                  x2={x + 10}
                  y1={ledgerY}
                  y2={ledgerY}
                  stroke="currentColor"
                />
              );
            })}
            <ellipse
              cx={x}
              cy={y}
              rx={glyph.stem ? 8 : 9}
              ry="6"
              fill={glyph.hollow ? "none" : ink}
              stroke={ink}
              strokeWidth={glyph.hollow ? 1.6 : 0}
            />
            {glyph.stem ? (
              <line
                x1={up ? x + 7 : x - 7}
                x2={up ? x + 7 : x - 7}
                y1={y}
                y2={up ? y - 32 : y + 32}
                stroke={ink}
              />
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

function ledgerSteps(step: number): number[] {
  const lines: number[] = [];
  if (step <= -2) {
    for (let value = -2; value >= step; value -= 2) lines.push(value);
  }
  if (step >= 10) {
    for (let value = 10; value <= step; value += 2) lines.push(value);
  }
  return lines;
}

function StaffLines({ y }: { y: number }) {
  return (
    <g>
      {[0, 1, 2, 3, 4].map((line) => (
        <line
          key={line}
          x1="16"
          x2="100%"
          y1={y + line * 12}
          y2={y + line * 12}
          stroke="currentColor"
        />
      ))}
    </g>
  );
}
