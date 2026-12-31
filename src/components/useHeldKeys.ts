"use client";

import { useState } from "react";
import {
  holdListen,
  holdNote,
  releaseListen,
  releaseNote,
  unionHeld,
} from "@/lib/heldNotes";

export function useHeldKeys() {
  const [mouseHeld, setMouseHeld] = useState<number[]>([]);
  const [midiHeld, setMidiHeld] = useState<number[]>([]);
  const [listenHeld, setListenHeld] = useState<number[]>([]);

  return {
    held: unionHeld(mouseHeld, midiHeld, listenHeld),
    mouseDown(midi: number) {
      setMouseHeld((held) => holdNote(held, midi));
    },
    mouseUp(midi: number) {
      setMouseHeld((held) => releaseNote(held, midi));
    },
    midiDown(midi: number) {
      setMidiHeld((held) => holdNote(held, midi));
    },
    midiUp(midi: number) {
      setMidiHeld((held) => releaseNote(held, midi));
    },
    listenDown(midi: number) {
      setListenHeld((held) => holdListen(held, midi));
    },
    listenUp(midi: number) {
      setListenHeld((held) => releaseListen(held, midi));
    },
    clearListen() {
      setListenHeld([]);
    },
  };
}
