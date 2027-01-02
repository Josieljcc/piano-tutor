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
  lessonClockOpen,
  lessonElapsedMs,
  lessonFlashAccepts,
  lessonTimeBar,
  type LessonPhase,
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
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [listenMidi, setListenMidi] = useState<number | null>(null);
  const [flash, setFlash] = useState<Flash | null>(null);
  const [phase, setPhase] = useState<LessonPhase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const answers = useRef<LessonAnswer[]>([]);
  const phaseRef = useRef<LessonPhase>("idle");
  const started = useRef(Date.now());
  const audio = useRef<AudioContext | null>(null);
  const alive = useRef(true);
  const flashTimer = useRef<number | null>(null);
  const timeoutTimer = useRef<number | null>(null);
  const listenGen = useRef(0);
  const current = lesson.steps[index];
  const done = phase === "done";
  const repairing = phase === "repair";

  function setLessonPhase(next: LessonPhase) {
    phaseRef.current = next;
    setPhase(next);
  }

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

  function clearTimeoutTimer() {
    if (timeoutTimer.current == null) return;
    window.clearTimeout(timeoutTimer.current);
    timeoutTimer.current = null;
  }

  function showFlash(nextFlash: Flash, after: LessonPhase) {
    setFlash(nextFlash);
    clearFlashTimer();
    flashTimer.current = window.setTimeout(() => {
      if (!alive.current) return;
      flashTimer.current = null;
      setFlash(null);
      if (after === "playing") {
        started.current = Date.now();
        setElapsed(0);
      }
      setLessonPhase(after);
    }, FLASH_MS);
  }

  function advanceOrFinish(next: LessonAnswer[]): LessonPhase {
    if (next.length >= lesson.steps.length) {
      void finish(next);
      return "done";
    }
    setIndex(next.length);
    return "playing";
  }

  function record(answer: LessonAnswer) {
    if (phaseRef.current === "done" || phaseRef.current === "repair") return;
    const expected = lesson.steps[answers.current.length];
    if (expected == null) return;
    clearTimeoutTimer();
    const next = [...answers.current, answer];
    answers.current = next;
    const judged = judgeLesson(lesson.steps.slice(0, next.length), next);
    const status = judged[judged.length - 1];
    setResults(judged);
    if (status === "wrong") {
      setLessonPhase("repair");
      showFlash(
        {
          midi: expected,
          played: answer.kind === "note" ? answer.midi : null,
          status,
        },
        "repair",
      );
      return;
    }
    const after = advanceOrFinish(next);
    setLessonPhase("flash");
    showFlash(
      {
        midi: expected,
        played: answer.kind === "note" ? answer.midi : null,
        status,
      },
      after,
    );
  }

  function completeRepair(note: number) {
    const expected = current;
    if (expected == null) return;
    clearTimeoutTimer();
    const after = advanceOrFinish(answers.current);
    setLessonPhase("found");
    showFlash(
      {
        midi: expected,
        played: note,
        status: "wrong",
      },
      after,
    );
  }

  function attack(note: number) {
    void hear(note);
    if (phaseRef.current === "done") return;
    if (phaseRef.current === "repair") {
      if (current == null || note !== current) return;
      completeRepair(note);
      return;
    }
    if (phaseRef.current === "idle") {
      if (note !== lesson.steps[0]) return;
      record({ kind: "note", midi: note, elapsedMs: 0 });
      return;
    }
    if (
      !lessonFlashAccepts({
        flashing: phaseRef.current === "flash" || phaseRef.current === "found",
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
        flashing: phaseRef.current === "flash" || phaseRef.current === "found",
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
    if (!lessonClockOpen(phase)) return;
    timeoutTimer.current = window.setTimeout(() => {
      timeoutTimer.current = null;
      if (phaseRef.current !== "playing") return;
      record({ kind: "timeout", elapsedMs: LESSON_LATE_MS });
    }, LESSON_LATE_MS);
    return () => clearTimeoutTimer();
  }, [phase, results.length]);

  useEffect(() => {
    if (!lessonClockOpen(phase)) return;
    let frame = 0;
    const tick = () => {
      setElapsed(Date.now() - started.current);
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [phase]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearFlashTimer();
      clearTimeoutTimer();
      void audio.current?.close();
    };
  }, []);

  const view = lessonView({
    current,
    flash,
    listenMidi,
    showGuide: lesson.showGuide,
    lastMidi: lesson.steps[lesson.steps.length - 1],
    repairing,
  });
  const bar = lessonTimeBar(elapsed);

  return (
    <main>
      <section className="room">
        <h1>{lesson.title}</h1>
        <p>{lesson.intro}</p>
        {phase === "idle" && current != null ? (
          <p>Play {noteName(current)} on the piano to start.</p>
        ) : null}
        {repairing && flash == null && current != null ? (
          <p>
            Wrong. Play{" "}
            {lesson.showName ? noteName(current) : "the highlighted key"}.
          </p>
        ) : null}
        {phase === "found" && flash != null ? (
          <p>
            Found {noteName(flash.midi)}. The first try still counts as wrong.
          </p>
        ) : null}
        <Staff
          notes={[{ midi: view.midi }]}
          clef={lesson.clef}
          currentIndexes={view.highlight ? [0] : undefined}
          statuses={view.status ? [view.status] : undefined}
        />
        {lesson.showName && view.showName ? <p>{noteName(view.midi)}</p> : null}
        {lessonClockOpen(phase) ? (
          <>
            <div className="timebar" aria-hidden="true">
              <span
                className="good"
                style={{ width: `${bar.mark * 100}%` }}
              />
              <span
                className="head"
                style={{ left: `${bar.head * 100}%` }}
              />
            </div>
            <p className="muted">{bar.caption}</p>
          </>
        ) : null}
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
