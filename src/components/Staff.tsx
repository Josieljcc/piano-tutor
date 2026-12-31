import { staffInk } from "@/lib/feedback";
import { staffPos } from "@/lib/notes";
import {
  barBeats,
  noteGlyph,
  staffFrame,
  staffLayout,
  stemUp,
  timeSigX,
} from "@/lib/staff";
import type { Status } from "@/server/judge/rules";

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
  currentIndexes,
  playheadBeat,
  statuses,
}: {
  notes: StaffNote[];
  clef: "treble" | "bass" | "grand";
  currentMidi?: number;
  currentIndexes?: number[];
  playheadBeat?: number | null;
  statuses?: (Status | null)[];
}) {
  const layout = staffLayout({ notes });
  const frame = staffFrame(clef);
  return (
    <svg
      className="staff"
      viewBox={`0 0 ${layout.width} ${frame.height}`}
      role="img"
      aria-label="Staff"
    >
      {clef !== "bass" ? (
        <>
          <text x="18" y="22" fontSize="12">
            Treble
          </text>
          <StaffLines y={frame.trebleTop} />
        </>
      ) : null}
      {clef !== "treble" ? (
        <>
          <text x="18" y={frame.bassLabelY} fontSize="12">
            Bass
          </text>
          <StaffLines y={frame.bassTop} />
        </>
      ) : null}
      {layout.timed ? (
        <text x={timeSigX(layout)} y="22" fontSize="12">
          4/4
        </text>
      ) : null}
      {layout.timed
        ? barBeats(layout.endBeat).map((beat) => (
            <line
              key={`bar-${beat}`}
              x1={layout.barX(beat)}
              x2={layout.barX(beat)}
              y1={frame.barY1}
              y2={frame.barY2}
              stroke="currentColor"
            />
          ))
        : null}
      {playheadBeat != null ? (
        <line
          x1={layout.beatX(playheadBeat)}
          x2={layout.beatX(playheadBeat)}
          y1={16}
          y2={frame.height - 12}
          stroke="#1f7a4d"
        />
      ) : null}
      {notes.map((note, index) => {
        const useClef =
          clef === "grand" ? (note.hand === "lh" ? "bass" : "treble") : clef;
        const pos = staffPos(note.midi, useClef);
        const base = useClef === "bass" && clef === "grand" ? frame.bassTop : 28;
        const y = base + 48 - pos.step * 6;
        const x = layout.beatX(note.startBeat ?? index);
        const glyph = noteGlyph(note.durBeat);
        const up = stemUp(pos.step);
        const ink = staffInk({
          current:
            note.midi === currentMidi ||
            Boolean(currentIndexes?.includes(index)),
          status: statuses?.[index],
        });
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
