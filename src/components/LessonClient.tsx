"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { notifyCatalogChanged } from "@/lib/catalog";
import { Keyboard } from "./Keyboard";
import { PhraseVerdict } from "./PhraseVerdict";
import { Staff } from "./Staff";
import { TutorPanel } from "./TutorPanel";
import { useHeldKeys } from "./useHeldKeys";
import { useMidi } from "./MidiProvider";
import { ensureAudio, TONE_MS, tone } from "@/lib/audio";
import { noteName, statusWord } from "@/lib/notes";
import type { Lesson } from "@/server/content";
import { judgeLesson, type LessonAnswer } from "@/server/judge/judge";
import { LESSON_LATE_MS, type Status } from "@/server/judge/rules";

const FLASH_MS = 400;

type Flash = {
  midi: number;
  played: number | null;
  status: Status;
};

export function LessonClient({
  lesson,
  persist = true,
}: {
  lesson: Lesson;
  persist?: boolean;
}) {
  const midi = useMidi();
  const keys = useHeldKeys();
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Status[]>([]);
  const [done, setDone] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [listenOn, setListenOn] = useState(false);
  const [flash, setFlash] = useState<Flash | null>(null);
  const answers = useRef<LessonAnswer[]>([]);
  const doneRef = useRef(false);
  const flashRef = useRef(false);
  const started = useRef(Date.now());
  const audio = useRef<AudioContext | null>(null);
  const alive = useRef(true);
  const listenTimer = useRef<number | null>(null);
  const flashTimer = useRef<number | null>(null);
  const current = lesson.steps[index];

  async function hear(note: number) {
    audio.current ??= new AudioContext();
    await ensureAudio(audio.current);
    tone(audio.current, note);
  }

  async function finish(next: LessonAnswer[]) {
    if (!persist) return;
    try {
      const response = await fetch(`/api/lessons/${lesson.id}/attempts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: next }),
      });
      if (!response.ok) {
        if (alive.current) setSaveError("The attempt could not be saved.");
        return;
      }
      const body = (await response.json()) as { results: Status[] };
      notifyCatalogChanged();
      if (!alive.current) return;
      setResults(body.results);
      setSaved(true);
    } catch {
      if (alive.current) setSaveError("The attempt could not be saved.");
    }
  }

  function clearFlashTimer() {
    if (flashTimer.current == null) return;
    window.clearTimeout(flashTimer.current);
    flashTimer.current = null;
  }

  function record(answer: LessonAnswer) {
    if (doneRef.current) return;
    const expected = lesson.steps[answers.current.length];
    if (expected == null) return;
    const next = [...answers.current, answer];
    answers.current = next;
    const judged = judgeLesson(lesson.steps.slice(0, next.length), next);
    setResults(judged);
    flashRef.current = true;
    setFlash({
      midi: expected,
      played: answer.kind === "note" ? answer.midi : null,
      status: judged[judged.length - 1],
    });
    if (next.length >= lesson.steps.length) {
      doneRef.current = true;
      setDone(true);
      void finish(next);
    } else {
      setIndex(next.length);
    }
    clearFlashTimer();
    flashTimer.current = window.setTimeout(() => {
      if (!alive.current) return;
      flashTimer.current = null;
      flashRef.current = false;
      setFlash(null);
      started.current = Date.now();
    }, FLASH_MS);
  }

  function attack(note: number) {
    void hear(note);
    if (doneRef.current) return;
    if (answers.current.length === 0) {
      if (note !== lesson.steps[0]) return;
      record({ kind: "note", midi: note, elapsedMs: 0 });
      return;
    }
    record({
      kind: "note",
      midi: note,
      elapsedMs: flashRef.current ? 0 : Date.now() - started.current,
    });
  }

  function mouseDown(note: number) {
    keys.mouseDown(note);
    attack(note);
  }

  function midiDown(note: number) {
    keys.midiDown(note);
    attack(note);
  }

  function clearListen() {
    if (listenTimer.current != null) {
      window.clearTimeout(listenTimer.current);
      listenTimer.current = null;
    }
    setListenOn(false);
    keys.clearListen();
  }

  async function listen() {
    if (current == null) return;
    const note = flash?.midi ?? current;
    clearListen();
    await hear(note);
    setListenOn(true);
    keys.listenDown(note);
    listenTimer.current = window.setTimeout(() => {
      if (!alive.current) return;
      keys.listenUp(note);
      setListenOn(false);
      listenTimer.current = null;
    }, TONE_MS);
  }

  useEffect(() => {
    if (answers.current.length === 0 || done || flash) return;
    started.current = Date.now();
    const timer = window.setTimeout(() => {
      record({ kind: "timeout", elapsedMs: LESSON_LATE_MS });
    }, LESSON_LATE_MS);
    return () => window.clearTimeout(timer);
  }, [results.length, done, flash]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (listenTimer.current != null) window.clearTimeout(listenTimer.current);
      clearFlashTimer();
      void audio.current?.close();
    };
  }, []);

  useEffect(() => {
    return midi.subscribe((note, on) => {
      if (on) midiDown(note);
      else keys.midiUp(note);
    });
  }, [midi]);

  const view = flash
    ? {
        midi: flash.midi,
        highlight: false,
        status: flash.status,
        guide: lesson.showGuide ? flash.midi : null,
        judged:
          flash.played == null
            ? []
            : [{ midi: flash.played, status: flash.status }],
      }
    : {
        midi: current ?? 60,
        highlight: true,
        status: null,
        guide: lesson.showGuide ? current : null,
        judged: [] as { midi: number; status: Status }[],
      };

  return (
    <main>
      <h1>{lesson.title}</h1>
      <p>{lesson.intro}</p>
      {results.length === 0 && current != null && !flash ? (
        <p>Play {noteName(current)} on the piano to start.</p>
      ) : null}
      <Staff
        notes={[{ midi: view.midi }]}
        clef={lesson.clef}
        currentIndexes={
          view.status ? undefined : view.highlight || listenOn ? [0] : undefined
        }
        statuses={view.status ? [view.status] : undefined}
      />
      {lesson.showName ? <p>{noteName(view.midi)}</p> : null}
      <button type="button" onClick={() => void listen()}>
        Listen
      </button>
      <Keyboard
        onNote={mouseDown}
        onRelease={keys.mouseUp}
        lit={view.guide}
        held={keys.held}
        judged={view.judged}
      />
      <p>
        {results.map((status, i) => (
          <span key={i}> {statusWord(status)}</span>
        ))}
      </p>
      {done ? <PhraseVerdict results={results} /> : null}
      {saveError ? <p className="error">{saveError}</p> : null}
      <TutorPanel active={persist && saved && !saveError} />
      {done && (!persist || saved || saveError) ? (
        <Link href="/">Back to practice</Link>
      ) : null}
    </main>
  );
}
