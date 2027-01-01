"use client";

import { useEffect, useState } from "react";
import { noteName } from "@/lib/notes";
import { useMidi } from "./MidiProvider";

export function MidiBar() {
  const midi = useMidi();
  const [lastMidi, setLastMidi] = useState<number | null>(null);

  useEffect(() => {
    return midi.subscribe((note, on) => {
      if (on) setLastMidi(note);
    });
  }, [midi.subscribe]);

  return (
    <div className="midi-bar">
      <button type="button" onClick={() => void midi.connect()}>
        Connect piano
      </button>
      <span>{midi.status}</span>
      {midi.inputs.length > 0 ? (
        <select
          value={midi.selectedId}
          onChange={(event) => midi.select(event.target.value)}
        >
          {midi.inputs.map((input) => (
            <option key={input.id} value={input.id}>
              {input.name}
            </option>
          ))}
        </select>
      ) : null}
      {lastMidi != null ? <span>Last note: {noteName(lastMidi)}</span> : null}
      {midi.error ? <span className="error">{midi.error}</span> : null}
    </div>
  );
}
