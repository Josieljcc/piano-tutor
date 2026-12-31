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
import { idleLessonKey } from "@/lib/lessonStart";
import { noteName, statusWord } from "@/lib/notes";
import type { Lesson } from "@/server/content";
import { judgeLesson, type LessonAnswer } from "@/server/judge/judge";
import { LESSON_LATE_MS, type Status } from "@/server/judge/rules";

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
  const [armed, setArmed] = useState(false);
  const answers = useRef<LessonAnswer[]>([]);
  const doneRef = useRef(false);
  const armedRef = useRef(false);
  const started = useRef(Date.now());
  const audio = useRef<AudioContext | null>(null);
  const alive = useRef(true);
  const playRef = useRef<(note: number) => void>(() => undefined);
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

  function record(answer: LessonAnswer) {
    if (doneRef.current) return;
    const next = [...answers.current, answer];
    answers.current = next;
    setResults(judgeLesson(lesson.steps.slice(0, next.length), next));
    if (next.length >= lesson.steps.length) {
      void finish(next);
      return;
    }
    setIndex(next.length);
    started.current = Date.now();
  }

  function play(note: number) {
    void hear(note);
    if (!armedRef.current) {
      const first = lesson.steps[0];
      if (first == null || idleLessonKey(first, note) === "ignore") return;
      armedRef.current = true;
      setArmed(true);
      record({ kind: "note", midi: note, elapsedMs: 0 });
      return;
    }
    record({
      kind: "note",
      midi: note,
      elapsedMs: Date.now() - started.current,
    });
  }

  playRef.current = play;

  useEffect(() => {
    if (!armed || done) return;
    started.current = Date.now();
    const timer = window.setTimeout(() => {
      record({ kind: "timeout", elapsedMs: LESSON_LATE_MS });
    }, LESSON_LATE_MS);
    return () => window.clearTimeout(timer);
  }, [armed, index, done]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      void audio.current?.close();
    };
  }, []);

  useEffect(() => {
    return midi.subscribe((note, on) => {
      if (on) playRef.current(note);
    });
  }, [midi]);

  return (
    <main>
      <h1>{lesson.title}</h1>
      <p>{lesson.intro}</p>
      {!armed && current != null ? (
        <p>Play {noteName(current)} on the piano to start.</p>
      ) : null}
      <Staff
        notes={[{ midi: current ?? 60 }]}
        clef={lesson.clef}
        currentMidi={current}
      />
      {lesson.showName && current ? <p>{noteName(current)}</p> : null}
      <button
        type="button"
        onClick={() => {
          if (current != null) void hear(current);
        }}
      >
        Listen
      </button>
      <Keyboard onNote={play} lit={lesson.showGuide ? current : null} />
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
