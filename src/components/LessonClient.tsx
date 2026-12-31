"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { notifyCatalogChanged } from "@/lib/catalog";
import { Keyboard } from "./Keyboard";
import { PhraseVerdict } from "./PhraseVerdict";
import { Staff } from "./Staff";
import { TutorPanel } from "./TutorPanel";
import { useMidi } from "./MidiProvider";
import { ensureAudio, tone } from "@/lib/audio";
import { holdNote, releaseNote } from "@/lib/heldNotes";
import { noteName, statusWord } from "@/lib/notes";
import type { Lesson } from "@/server/content";
import { judgeLesson, type LessonAnswer } from "@/server/judge/judge";
import { LESSON_LATE_MS, type Status } from "@/server/judge/rules";

const FLASH_MS = 400;
const TONE_MS = 450;

export function LessonClient({
  lesson,
  persist = true,
}: {
  lesson: Lesson;
  persist?: boolean;
}) {
  const midi = useMidi();
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Status[]>([]);
  const [done, setDone] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [held, setHeld] = useState<number[]>([]);
  const [flash, setFlash] = useState<{
    midi: number;
    played: number | null;
    status: Status;
  } | null>(null);
  const [judgedKeys, setJudgedKeys] = useState<
    { midi: number; status: Status }[]
  >([]);
  const [listenMidi, setListenMidi] = useState<number | null>(null);
  const answers = useRef<LessonAnswer[]>([]);
  const doneRef = useRef(false);
  const flashRef = useRef(false);
  const started = useRef(Date.now());
  const audio = useRef<AudioContext | null>(null);
  const alive = useRef(true);
  const listenTimer = useRef<number | null>(null);
  const current = lesson.steps[index];

  async function hear(note: number) {
    audio.current ??= new AudioContext();
    await ensureAudio(audio.current);
    tone(audio.current, note);
  }

  async function finish(next: LessonAnswer[]) {
    doneRef.current = true;
    setDone(true);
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

  function showFlash(
    next: LessonAnswer[],
    judged: Status[],
    midiNote: number,
    played: number | null,
  ) {
    const status = judged[judged.length - 1] ?? "late";
    flashRef.current = true;
    setFlash({ midi: midiNote, played, status });
    setJudgedKeys(played == null ? [] : [{ midi: played, status }]);
    window.setTimeout(() => {
      if (!alive.current) return;
      flashRef.current = false;
      setFlash(null);
      setResults(judged);
      if (next.length >= lesson.steps.length) {
        void finish(next);
        return;
      }
      setIndex(next.length);
      started.current = Date.now();
    }, FLASH_MS);
  }

  function record(answer: LessonAnswer) {
    if (doneRef.current || flashRef.current) return;
    const expected = lesson.steps[answers.current.length];
    if (expected == null) return;
    const next = [...answers.current, answer];
    answers.current = next;
    const judged = judgeLesson(lesson.steps.slice(0, next.length), next);
    showFlash(
      next,
      judged,
      expected,
      answer.kind === "note" ? answer.midi : null,
    );
  }

  function play(note: number) {
    void hear(note);
    setHeld((currentHeld) => holdNote(currentHeld, note));
    if (flashRef.current || doneRef.current) return;
    if (answers.current.length === 0) {
      if (note !== lesson.steps[0]) return;
      record({ kind: "note", midi: note, elapsedMs: 0 });
      return;
    }
    record({
      kind: "note",
      midi: note,
      elapsedMs: Date.now() - started.current,
    });
  }

  function release(note: number) {
    setHeld((currentHeld) => releaseNote(currentHeld, note));
  }

  async function listen() {
    if (current == null) return;
    await hear(current);
    if (listenTimer.current != null) window.clearTimeout(listenTimer.current);
    setListenMidi(current);
    setHeld((currentHeld) => holdNote(currentHeld, current));
    listenTimer.current = window.setTimeout(() => {
      if (!alive.current) return;
      setListenMidi(null);
      setHeld((currentHeld) => releaseNote(currentHeld, current));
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
      void audio.current?.close();
    };
  }, []);

  useEffect(() => {
    return midi.subscribe((note, on) => {
      if (on) play(note);
      else release(note);
    });
  }, [midi]);

  const staffMidi = flash?.midi ?? listenMidi ?? current ?? 60;
  const staffCurrent = flash ? undefined : (listenMidi ?? current);
  const guide = lesson.showGuide ? (flash?.midi ?? current) : null;

  return (
    <main>
      <h1>{lesson.title}</h1>
      <p>{lesson.intro}</p>
      {results.length === 0 && current != null && !flash ? (
        <p>Play {noteName(current)} on the piano to start.</p>
      ) : null}
      <Staff
        notes={[{ midi: staffMidi }]}
        clef={lesson.clef}
        currentMidi={staffCurrent}
        statuses={flash ? [flash.status] : undefined}
      />
      {lesson.showName && (flash?.midi ?? current) ? (
        <p>{noteName(flash?.midi ?? current ?? 60)}</p>
      ) : null}
      <button type="button" onClick={() => void listen()}>
        Listen
      </button>
      <Keyboard
        onNote={play}
        onRelease={release}
        lit={guide}
        held={held}
        judged={judgedKeys}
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
