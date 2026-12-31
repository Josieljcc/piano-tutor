"use client";

import { useEffect, useState } from "react";
import { SliceClient } from "./SliceClient";
import type { Slice } from "@/server/content";

export const TASK_EVENT = "piano-task";

export function SliceSession({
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
  const [session, setSession] = useState(0);
  useEffect(() => {
    const restart = () => setSession((value) => value + 1);
    window.addEventListener(TASK_EVENT, restart);
    return () => window.removeEventListener(TASK_EVENT, restart);
  }, []);
  return (
    <SliceClient
      key={session}
      slice={slice}
      initialTempo={initialTempo}
      fromBar={fromBar}
      toBar={toBar}
    />
  );
}
