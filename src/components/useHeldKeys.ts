"use client";

import { useEffect, useRef, useState } from "react";
import {
  holdListen,
  holdNote,
  releaseListen,
  releaseNote,
  unionHeld,
} from "@/lib/heldNotes";
import { useMidi } from "./MidiProvider";

export function useHeldKeys(onAttack: (midi: number) => void) {
  const midi = useMidi();
  const attackRef = useRef(onAttack);
  attackRef.current = onAttack;
  const [mouseHeld, setMouseHeld] = useState<number[]>([]);
  const [midiHeld, setMidiHeld] = useState<number[]>([]);
  const [listenHeld, setListenHeld] = useState<number[]>([]);

  useEffect(() => {
    return midi.subscribe((note, on) => {
      if (on) {
        setMidiHeld((held) => holdNote(held, note));
        attackRef.current(note);
        return;
      }
      setMidiHeld((held) => releaseNote(held, note));
    });
  }, [midi]);

  return {
    held: unionHeld(mouseHeld, midiHeld, listenHeld),
    mouseDown(note: number) {
      setMouseHeld((held) => holdNote(held, note));
      attackRef.current(note);
    },
    mouseUp(note: number) {
      setMouseHeld((held) => releaseNote(held, note));
    },
    listenDown(note: number) {
      setListenHeld((held) => holdListen(held, note));
    },
    listenUp(note: number) {
      setListenHeld((held) => releaseListen(held, note));
    },
    clearListen() {
      setListenHeld([]);
    },
  };
}
