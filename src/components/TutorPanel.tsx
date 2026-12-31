"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TASK_EVENT } from "./SliceSession";
import { taskHref } from "@/lib/taskHref";
import type { TutorReply } from "@/server/tutor/schema";

export function TutorPanel({ active }: { active: boolean }) {
  const [reply, setReply] = useState<TutorReply | null>(null);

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
        if (!cancelled) setReply(body);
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
  return (
    <section className="panel">
      <h2>Tutor</h2>
      <p>{reply.speech}</p>
      {href ? (
        <p>
          <Link
            href={href}
            onClick={(event) => {
              if (`${window.location.pathname}${window.location.search}` === href) {
                event.preventDefault();
                window.dispatchEvent(new Event(TASK_EVENT));
              }
            }}
          >
            Practice the proposed task
          </Link>
        </p>
      ) : null}
    </section>
  );
}
