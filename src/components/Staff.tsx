import { staffPos } from "@/lib/notes";

type StaffNote = {
  midi: number;
  hand?: "rh" | "lh";
  startBeat?: number;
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
  const beats = notes.map((note, index) => note.startBeat ?? index);
  const maxBeat = Math.max(0, ...beats);
  const width = Math.max(280, 92 + (maxBeat + 1) * 36);
  const height = clef === "grand" ? 180 : 120;
  return (
    <svg
      className="staff"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Staff"
    >
      {clef !== "bass" ? (
        <>
          <text x="18" y="22" fontSize="12">
            Treble
          </text>
          <StaffLines y={28} />
        </>
      ) : null}
      {clef !== "treble" ? (
        <>
          <text x="18" y={clef === "grand" ? 102 : 22} fontSize="12">
            Bass
          </text>
          <StaffLines y={clef === "grand" ? 108 : 28} />
        </>
      ) : null}
      {playheadBeat != null && playheadBeat >= 0 ? (
        <line
          x1={56 + playheadBeat * 36}
          x2={56 + playheadBeat * 36}
          y1={clef === "grand" ? 16 : 16}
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
        const x = 56 + (note.startBeat ?? index) * 36;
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
              rx="8"
              ry="6"
              fill={note.midi === currentMidi ? "#7dd3a7" : "currentColor"}
            />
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
