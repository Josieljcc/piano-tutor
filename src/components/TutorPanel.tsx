"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { taskHref, withRestart } from "@/lib/taskHref";
import type { TutorReply } from "@/server/tutor/schema";

export function TutorPanel({ active }: { active: boolean }) {
  const [reply, setReply] = useState<TutorReply | null>(null);
  const [restart, setRestart] = useState(0);

  useEffect(() => {
    if (!active) {
      setReply(null);
      return;
    }
    let cancelled = false;
    void fetch("/api/tutor", { method: "POST" })
      .then(async (response) => {
        if (!response.ok) throw new Error("tutor unavailable");
        return (await response.json()) as TutorReply;
      })
      .then((body: TutorReply) => {
        if (!cancelled) {
          setReply(body);
          setRestart(Date.now());
        }
      })
      .catch(() => {
        if (!cancelled) {
          setReply({
            available: false,
            speech: "The tutor model is unavailable. Practice still works.",
            task: null,
            attemptId: null,
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [active]);

  if (!active) return null;
  if (!reply) return <p className="muted">The tutor is reading the judge result.</p>;
  const href = reply.task ? taskHref(reply.task, reply.attemptId) : null;
  const practiceHref = href ? withRestart(href, restart) : null;
  return (
    <section className="panel">
      <h2>Tutor</h2>
      <p>{reply.speech}</p>
      {practiceHref ? (
        <p>
          <Link href={practiceHref}>Practice the proposed task</Link>
        </p>
      ) : null}
    </section>
  );
}
