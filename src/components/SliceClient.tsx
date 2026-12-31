"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { notifyCatalogChanged } from "@/lib/catalog";
import { Keyboard } from "./Keyboard";
import { PhraseVerdict } from "./PhraseVerdict";
import { Staff } from "./Staff";
import { TutorPanel } from "./TutorPanel";
import { useMidi } from "./MidiProvider";
import { click, ensureAudio, TONE_MS, tone } from "@/lib/audio";
import { sliceJudgedKeys, sliceStaffStatuses } from "@/lib/feedback";
import {
  holdListen,
  holdNote,
  releaseListen,
  releaseNote,
  unionHeld,
} from "@/lib/heldNotes";
import { beatFromElapsed, beatMs, countInNumber, midiAtMs } from "@/lib/pulse";
import { COUNT_IN_BEATS } from "@/lib/staff";
import type { Slice } from "@/server/content";
import { judgeSlice } from "@/server/judge/judge";
import {
  SLICE_EARLY_MS,
  SLICE_LATE_TAIL_MS,
  type Status,
} from "@/server/judge/rules";

export function SliceClient({
  slice,
  initialTempo,
  fromBar,
  toBar,
}: {
  slice: Slice;
  initialTempo?: number;
  fromBar?: number;
  toBar?: number;
}) {
  const midi = useMidi();
  const [tempo, setTempo] = useState(
    clampTempo(initialTempo ?? slice.tempoBpm),
  );
  const [audible, setAudible] = useState(true);
  const [running, setRunning] = useState(false);
  const [playhead, setPlayhead] = useState<number | null>(null);
  const [results, setResults] = useState<Status[]>([]);
  const [played, setPlayed] = useState<{ midi: number; atMs: number }[]>([]);
  const [saveError, setSaveError] = useState("");
  const [finished, setFinished] = useState(false);
  const [judged, setJudged] = useState(false);
  const [mouseHeld, setMouseHeld] = useState<number[]>([]);
  const [midiHeld, setMidiHeld] = useState<number[]>([]);
  const [listenHeld, setListenHeld] = useState<number[]>([]);
  const [listenIndexes, setListenIndexes] = useState<number[]>([]);
  const events = useRef<{ midi: number; atMs: number }[]>([]);
  const beatZeroAudioRef = useRef<number | null>(null);
  const endAudioRef = useRef<number | null>(null);
  const runningRef = useRef(false);
  const audio = useRef<AudioContext | null>(null);
  const runAbort = useRef<AbortController | null>(null);
  const tickRef = useRef<number | null>(null);
  const alive = useRef(true);
  const listenTimers = useRef<number[]>([]);
  const tempoRef = useRef(tempo);
  tempoRef.current = tempo;

  async function context(): Promise<AudioContext> {
    audio.current ??= new AudioContext();
    await ensureAudio(audio.current);
    return audio.current;
  }

  async function hear(note: number) {
    tone(await context(), note);
  }

  function attack(note: number) {
    void hear(note);
    const ctx = audio.current;
    const beatZero = beatZeroAudioRef.current;
    if (!ctx || beatZero == null) return;
    if (endAudioRef.current != null && ctx.currentTime > endAudioRef.current) {
      return;
    }
    const atMs = midiAtMs(ctx.currentTime, beatZero);
    if (atMs < -SLICE_EARLY_MS) return;
    events.current = [...events.current, { midi: note, atMs }];
    setPlayed(events.current);
    setResults(
      judgeSlice(
        slice.notes.map((item) => ({ midi: item.midi, startBeat: item.startBeat })),
        events.current,
        tempoRef.current,
      ),
    );
  }

  function mouseDown(note: number) {
    setMouseHeld((held) => holdNote(held, note));
    attack(note);
  }

  function mouseUp(note: number) {
    setMouseHeld((held) => releaseNote(held, note));
  }

  function midiDown(note: number) {
    setMidiHeld((held) => holdNote(held, note));
    attack(note);
  }

  function midiUp(note: number) {
    setMidiHeld((held) => releaseNote(held, note));
  }

  function beginRun() {
    runAbort.current?.abort();
    const abort = new AbortController();
    runAbort.current = abort;
    return abort.signal;
  }

  function clearListen() {
    for (const timer of listenTimers.current) window.clearTimeout(timer);
    listenTimers.current = [];
    if (!alive.current) return;
    setListenIndexes([]);
    setListenHeld([]);
  }

  function highlightListen(index: number, note: number) {
    setListenIndexes((current) =>
      current.includes(index) ? current : [...current, index],
    );
    setListenHeld((held) => holdListen(held, note));
    const timer = window.setTimeout(() => {
      if (!alive.current) return;
      setListenIndexes((current) => current.filter((item) => item !== index));
      setListenHeld((held) => releaseListen(held, note));
    }, TONE_MS);
    listenTimers.current.push(timer);
  }

  async function listen() {
    if (runningRef.current) return;
    const signal = beginRun();
    clearListen();
    try {
      const ctx = await context();
      signal.throwIfAborted();
      const beat = beatMs(clampTempo(tempo));
      await Promise.all(
        slice.notes.map((note, index) =>
          wait(note.startBeat * beat, signal).then(() => {
            tone(ctx, note.midi);
            highlightListen(index, note.midi);
          }),
        ),
      );
    } catch (error) {
      clearListen();
      if (signal.aborted) return;
      throw error;
    }
  }

  async function runTimedSlice(signal: AbortSignal) {
    const ctx = await context();
    signal.throwIfAborted();
    events.current = [];
    setPlayed([]);
    setResults([]);
    setSaveError("");
    const bpm = clampTempo(tempo);
    const beat = beatMs(bpm);
    const origin = ctx.currentTime;
    const beatZeroAudio = origin + (COUNT_IN_BEATS * beat) / 1000;
    beatZeroAudioRef.current = beatZeroAudio;
    const lastBeat = Math.max(...slice.notes.map((note) => note.startBeat), 0);
    const endAudio = beatZeroAudio + (lastBeat * beat + SLICE_LATE_TAIL_MS) / 1000;
    endAudioRef.current = endAudio;
    const lastClick = Math.floor((endAudio - origin) * 1000 / beat);
    if (audible) {
      for (let i = 0; i <= lastClick; i += 1) {
        click(ctx, i % COUNT_IN_BEATS === 0, origin + (i * beat) / 1000);
      }
    }
    await new Promise<void>((resolve, reject) => {
      const onAbort = () => {
        reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
      };
      signal.addEventListener("abort", onAbort, { once: true });
      const frame = () => {
        if (signal.aborted) {
          onAbort();
          return;
        }
        const now = ctx.currentTime;
        setPlayhead(beatFromElapsed((now - origin) * 1000, bpm) - COUNT_IN_BEATS);
        if (now >= endAudio) {
          signal.removeEventListener("abort", onAbort);
          resolve();
          return;
        }
        tickRef.current = window.requestAnimationFrame(frame);
      };
      tickRef.current = window.requestAnimationFrame(frame);
    });
    const statuses = judgeSlice(
      slice.notes.map((note) => ({ midi: note.midi, startBeat: note.startBeat })),
      events.current,
      bpm,
    );
    setResults(statuses);
    setJudged(true);
  }

  function clearPulse() {
    stopTick();
    beatZeroAudioRef.current = null;
    endAudioRef.current = null;
    if (alive.current) setPlayhead(null);
  }

  async function saveAttempt() {
    try {
      const response = await fetch(`/api/slices/${slice.id}/attempts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          events: events.current,
          tempoBpm: clampTempo(tempo),
          fromBar,
          toBar,
        }),
      });
      if (!response.ok) {
        if (alive.current) setSaveError("The attempt could not be saved.");
        return;
      }
      const body = (await response.json()) as { results: Status[] };
      notifyCatalogChanged();
      if (!alive.current) return;
      setResults(body.results);
      setFinished(true);
    } catch {
      if (alive.current) setSaveError("The attempt could not be saved.");
    }
  }

  async function start() {
    if (runningRef.current) return;
    const signal = beginRun();
    clearListen();
    runningRef.current = true;
    setRunning(true);
    setFinished(false);
    setJudged(false);
    try {
      await runTimedSlice(signal);
      await saveAttempt();
    } catch {
      if (signal.aborted || !alive.current) return;
      setSaveError("The sound could not start.");
    } finally {
      clearPulse();
      runningRef.current = false;
      if (alive.current) setRunning(false);
    }
  }

  function stopTick() {
    if (tickRef.current == null) return;
    window.cancelAnimationFrame(tickRef.current);
    tickRef.current = null;
  }

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      runAbort.current?.abort();
      runningRef.current = false;
      clearPulse();
      clearListen();
      void audio.current?.close();
    };
  }, []);

  useEffect(() => {
    return midi.subscribe((note, on) => {
      if (on) midiDown(note);
      else midiUp(note);
    });
  }, [midi, slice]);

  const clef =
    slice.hand === "lh" ? "bass" : slice.hand === "both" ? "grand" : "treble";
  const staffNotes = slice.notes.map((note) => ({
    midi: note.midi,
    startBeat: note.startBeat,
  }));
  const listening = listenIndexes.length > 0;
  const staffStatuses = listening
    ? undefined
    : sliceStaffStatuses({
        notes: staffNotes,
        results,
        events: played,
        playheadBeat: playhead,
        tempoBpm: clampTempo(tempo),
        running,
      });
  const judgedKeys = sliceJudgedKeys({
    notes: staffNotes,
    events: played,
    tempoBpm: clampTempo(tempo),
  });

  return (
    <main>
      <h1>{slice.title}</h1>
      {playhead != null ? <CountIn beat={playhead} /> : null}
      <Staff
        notes={slice.notes}
        clef={clef}
        currentIndexes={listenIndexes}
        playheadBeat={playhead}
        statuses={staffStatuses}
      />
      <label>
        Tempo
        <input
          type="number"
          min={32}
          max={140}
          value={tempo}
          onChange={(event) => setTempo(clampTempo(Number(event.target.value)))}
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={audible}
          onChange={(event) => setAudible(event.target.checked)}
        />
        Audible metronome
      </label>
      <button
        type="button"
        onClick={() => {
          void listen().catch(() => undefined);
        }}
        disabled={running}
      >
        Listen
      </button>
      <button type="button" onClick={() => void start()} disabled={running}>
        Start
      </button>
      <Keyboard
        onNote={mouseDown}
        onRelease={mouseUp}
        held={unionHeld(mouseHeld, midiHeld, listenHeld)}
        judged={judgedKeys}
      />
      {judged ? <PhraseVerdict results={results} /> : null}
      {saveError ? <p className="error">{saveError}</p> : null}
      <TutorPanel active={finished && !saveError} />
      {!running && (results.length === 0 || finished || saveError) ? (
        <Link href="/">Back to practice</Link>
      ) : null}
    </main>
  );
}

function CountIn({ beat }: { beat: number }) {
  const count = countInNumber(beat);
  if (count == null) return null;
  return (
    <p className="count-in" aria-live="polite">
      {count}
    </p>
  );
}

function clampTempo(value: number): number {
  if (!Number.isFinite(value)) return 60;
  return Math.min(140, Math.max(32, value));
}

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    let timer = 0;
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
    };
    timer = window.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
    if (signal.aborted) onAbort();
  });
}
