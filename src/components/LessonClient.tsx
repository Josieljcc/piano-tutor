"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { notifyCatalogChanged } from "@/lib/catalog";
import { Keyboard } from "./Keyboard";
import { PhraseVerdict } from "./PhraseVerdict";
import { Staff } from "./Staff";
import { TutorPanel } from "./TutorPanel";
import { useHeldKeys } from "./useHeldKeys";
import { ensureAudio, tone } from "@/lib/audio";
import {
  lessonElapsedMs,
  lessonFlashAccepts,
  lessonTimeoutOpen,
} from "@/lib/lessonClock";
import { lessonView } from "@/lib/lessonView";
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
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Status[]>([]);
  const [done, setDone] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [listenMidi, setListenMidi] = useState<number | null>(null);
  const [flash, setFlash] = useState<Flash | null>(null);
  const answers = useRef<LessonAnswer[]>([]);
  const doneRef = useRef(false);
  const flashRef = useRef(false);
  const started = useRef(Date.now());
  const audio = useRef<AudioContext | null>(null);
  const alive = useRef(true);
  const flashTimer = useRef<number | null>(null);
  const listenGen = useRef(0);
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
      started.current = Date.now();
      setFlash(null);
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
    if (
      !lessonFlashAccepts({
        flashing: flashRef.current,
        midi: note,
        nextExpected: lesson.steps[answers.current.length],
      })
    ) {
      return;
    }
    record({
      kind: "note",
      midi: note,
      elapsedMs: lessonElapsedMs({
        answered: answers.current.length,
        flashing: flashRef.current,
        startedAt: started.current,
        now: Date.now(),
      }),
    });
  }

  const keys = useHeldKeys(attack);

  function clearListen() {
    setListenMidi(null);
    keys.clearListen();
  }

  async function listen() {
    if (current == null && flash == null) return;
    const note = flash?.midi ?? current;
    if (note == null) return;
    const gen = listenGen.current + 1;
    listenGen.current = gen;
    clearListen();
    await hear(note);
    if (!alive.current || listenGen.current !== gen) return;
    setListenMidi(note);
    keys.listenHold(note, () => {
      if (!alive.current || listenGen.current !== gen) return;
      setListenMidi(null);
    });
  }

  useEffect(() => {
    if (
      !lessonTimeoutOpen({
        answered: answers.current.length,
        done,
        flashing: flash != null,
      })
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      record({ kind: "timeout", elapsedMs: LESSON_LATE_MS });
    }, LESSON_LATE_MS);
    return () => window.clearTimeout(timer);
  }, [results.length, done, flash]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearFlashTimer();
      void audio.current?.close();
    };
  }, []);

  const view = lessonView({
    current,
    flash,
    listenMidi,
    showGuide: lesson.showGuide,
    lastMidi: lesson.steps[lesson.steps.length - 1],
  });

  return (
    <main>
      <section className="room">
        <h1>{lesson.title}</h1>
        <p>{lesson.intro}</p>
        {results.length === 0 && current != null && !flash ? (
          <p>Play {noteName(current)} on the piano to start.</p>
        ) : null}
        <Staff
          notes={[{ midi: view.midi }]}
          clef={lesson.clef}
          currentIndexes={view.highlight ? [0] : undefined}
          statuses={view.status ? [view.status] : undefined}
        />
        {lesson.showName && view.showName ? <p>{noteName(view.midi)}</p> : null}
        <div className="transport">
          <button type="button" onClick={() => void listen()}>
            Listen
          </button>
        </div>
        <Keyboard
          onNote={keys.mouseDown}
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
      </section>
    </main>
  );
}
