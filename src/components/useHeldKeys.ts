"use client";

import { useEffect, useRef, useState } from "react";
import { TONE_MS } from "@/lib/audio";
import {
  holdListen,
  holdNote,
  releaseListen,
  releaseNote,
  unionHeld,
} from "@/lib/heldNotes";
import { useMidi } from "./MidiProvider";

export function useHeldKeys(onAttack: (midi: number) => void) {
  const { subscribe } = useMidi();
  const attackRef = useRef(onAttack);
  attackRef.current = onAttack;
  const [mouseHeld, setMouseHeld] = useState<number[]>([]);
  const [midiHeld, setMidiHeld] = useState<number[]>([]);
  const [listenHeld, setListenHeld] = useState<number[]>([]);
  const listenTimers = useRef<number[]>([]);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      for (const timer of listenTimers.current) window.clearTimeout(timer);
      listenTimers.current = [];
    };
  }, []);

  useEffect(() => {
    return subscribe((note, on) => {
      if (on) {
        setMidiHeld((held) => holdNote(held, note));
        attackRef.current(note);
        return;
      }
      setMidiHeld((held) => releaseNote(held, note));
    });
  }, [subscribe]);

  function clearListen() {
    for (const timer of listenTimers.current) window.clearTimeout(timer);
    listenTimers.current = [];
    setListenHeld([]);
  }

  return {
    held: unionHeld(mouseHeld, midiHeld, listenHeld),
    mouseDown(note: number) {
      setMouseHeld((held) => holdNote(held, note));
      attackRef.current(note);
    },
    mouseUp(note: number) {
      setMouseHeld((held) => releaseNote(held, note));
    },
    listenHold(note: number, onEnd?: () => void) {
      setListenHeld((held) => holdListen(held, note));
      const timer = window.setTimeout(() => {
        if (!alive.current) return;
        setListenHeld((held) => releaseListen(held, note));
        onEnd?.();
      }, TONE_MS);
      listenTimers.current.push(timer);
    },
    clearListen,
  };
}
