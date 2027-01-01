import {
  LESSON_CORRECT_MS,
  SLICE_CORRECT_AFTER_MS,
  SLICE_EARLY_MS,
  SLICE_LATE_TAIL_MS,
  type Status,
} from "./rules";

export type LessonAnswer =
  | { kind: "note"; midi: number; elapsedMs: number }
  | { kind: "timeout"; elapsedMs: number };

export type SliceNote = {
  midi: number;
  startBeat: number;
};

export type SliceEvent = {
  midi: number;
  atMs: number;
};

type SliceCluster = {
  startMs: number;
  open: number;
  close: number;
  inclusive: boolean;
  notes: { index: number; midi: number }[];
};

export type SliceMatch = {
  notes: Status[];
  attacks: { midi: number; status: Status | null; assigned: number | null }[];
};

export function judgeLesson(
  expected: number[],
  answers: LessonAnswer[],
): Status[] {
  return expected.map((want, index) => {
    const answer = answers[index];
    if (!answer || answer.kind === "timeout") return "late";
    if (answer.midi !== want) return "wrong";
    return answer.elapsedMs <= LESSON_CORRECT_MS ? "correct" : "late";
  });
}

export function judgeSlice(
  notes: SliceNote[],
  events: SliceEvent[],
  tempoBpm: number,
): Status[] {
  return judgeSliceMatch(notes, events, tempoBpm).notes;
}

export function judgeSliceMatch(
  notes: SliceNote[],
  events: SliceEvent[],
  tempoBpm: number,
): SliceMatch {
  const out: Status[] = notes.map(() => "late");
  const eventStatus: (Status | null)[] = events.map(() => null);
  const assigned: (number | null)[] = events.map(() => null);
  const matched = notes.map(() => false);
  if (tempoBpm <= 0 || notes.length === 0) {
    return sliceMatch(events, out, eventStatus, assigned);
  }

  const clusters = sliceClusters(notes, tempoBpm);
  const used = events.map(() => false);

  for (const cluster of clusters) {
    matchPitch(cluster, events, used, matched, out, eventStatus, assigned);
    matchWrong(cluster, events, used, matched, out, eventStatus, assigned);
  }

  for (let i = 0; i < events.length; i += 1) {
    if (eventStatus[i] != null) continue;
    if (clusters.some((cluster) => inSliceWindow(events[i].atMs, cluster))) {
      eventStatus[i] = "wrong";
    }
  }

  return sliceMatch(events, out, eventStatus, assigned);
}

export function sliceStaffStatuses(
  notes: SliceNote[],
  match: SliceMatch,
  playheadBeat: number | null,
  tempoBpm: number,
  running: boolean,
): (Status | null)[] {
  if (!running) return match.notes;
  const windows = sliceWindows(notes, tempoBpm);
  const matched = notes.map((_, index) =>
    match.attacks.some((attack) => attack.assigned === index),
  );
  if (playheadBeat == null) {
    return match.notes.map((status, index) => {
      if (status !== "late") return status;
      return matched[index] ? "late" : null;
    });
  }
  const nowMs = sliceBeatToMs(playheadBeat, tempoBpm);
  return match.notes.map((status, index) => {
    if (status !== "late") return status;
    if (matched[index]) return "late";
    const closed = windows.inclusive[index]
      ? nowMs > windows.closeMs[index]
      : nowMs >= windows.closeMs[index];
    return closed ? "late" : null;
  });
}

export function sliceJudgedKeys(
  match: SliceMatch,
): { midi: number; status: Status }[] {
  const judged: { midi: number; status: Status }[] = [];
  for (const attack of match.attacks) {
    if (!attack.status) continue;
    const existing = judged.find((item) => item.midi === attack.midi);
    if (!existing) {
      judged.push({ midi: attack.midi, status: attack.status });
      continue;
    }
    if (attack.assigned != null) existing.status = attack.status;
  }
  return judged;
}

function sliceMatch(
  events: SliceEvent[],
  out: Status[],
  eventStatus: (Status | null)[],
  assigned: (number | null)[],
): SliceMatch {
  return {
    notes: out,
    attacks: events.map((event, index) => ({
      midi: event.midi,
      status: eventStatus[index],
      assigned: assigned[index],
    })),
  };
}

function sliceWindows(
  notes: SliceNote[],
  tempoBpm: number,
): { closeMs: number[]; inclusive: boolean[] } {
  const closeMs = notes.map(() => 0);
  const inclusive = notes.map(() => false);
  if (tempoBpm <= 0 || notes.length === 0) return { closeMs, inclusive };
  for (const cluster of sliceClusters(notes, tempoBpm)) {
    for (const note of cluster.notes) {
      closeMs[note.index] = cluster.close;
      inclusive[note.index] = cluster.inclusive;
    }
  }
  return { closeMs, inclusive };
}

function sliceClusters(
  notes: SliceNote[],
  tempoBpm: number,
): SliceCluster[] {
  const order = notes
    .map((note, index) => ({ note, index }))
    .sort((a, b) => {
      if (a.note.startBeat !== b.note.startBeat) {
        return a.note.startBeat - b.note.startBeat;
      }
      if (a.note.midi !== b.note.midi) return a.note.midi - b.note.midi;
      return a.index - b.index;
    });

  const clusters: SliceCluster[] = [];
  for (const item of order) {
    const startMs = sliceBeatToMs(item.note.startBeat, tempoBpm);
    const last = clusters[clusters.length - 1];
    if (!last || Math.abs(startMs - last.startMs) > 1) {
      clusters.push({
        startMs,
        open: 0,
        close: 0,
        inclusive: false,
        notes: [],
      });
    }
    clusters[clusters.length - 1].notes.push({
      index: item.index,
      midi: item.note.midi,
    });
  }

  for (let i = 0; i < clusters.length; i += 1) {
    clusters[i].open = clusters[i].startMs - SLICE_EARLY_MS;
    if (i + 1 < clusters.length) {
      clusters[i].close = clusters[i + 1].startMs - SLICE_EARLY_MS;
    } else {
      clusters[i].close = clusters[i].startMs + SLICE_LATE_TAIL_MS;
      clusters[i].inclusive = true;
    }
  }

  return clusters;
}

function inSliceWindow(atMs: number, cluster: SliceCluster): boolean {
  if (atMs < cluster.open) return false;
  return cluster.inclusive ? atMs <= cluster.close : atMs < cluster.close;
}

function sliceBeatToMs(beat: number, tempoBpm: number): number {
  return Math.round((beat * 60000) / tempoBpm);
}

function matchPitch(
  cluster: SliceCluster,
  events: SliceEvent[],
  used: boolean[],
  matched: boolean[],
  out: Status[],
  eventStatus: (Status | null)[],
  assigned: (number | null)[],
): void {
  for (const note of cluster.notes) {
    let best = -1;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < events.length; i += 1) {
      const event = events[i];
      if (
        used[i] ||
        event.midi !== note.midi ||
        !inSliceWindow(event.atMs, cluster)
      ) {
        continue;
      }
      const dist = Math.abs(event.atMs - cluster.startMs);
      if (
        dist < bestDist ||
        (dist === bestDist && (best < 0 || event.atMs < events[best].atMs))
      ) {
        best = i;
        bestDist = dist;
      }
    }
    if (best < 0) continue;
    used[best] = true;
    matched[note.index] = true;
    out[note.index] =
      events[best].atMs <= cluster.startMs + SLICE_CORRECT_AFTER_MS
        ? "correct"
        : "late";
    eventStatus[best] = out[note.index];
    assigned[best] = note.index;
  }
}

function matchWrong(
  cluster: SliceCluster,
  events: SliceEvent[],
  used: boolean[],
  matched: boolean[],
  out: Status[],
  eventStatus: (Status | null)[],
  assigned: (number | null)[],
): void {
  for (const note of cluster.notes) {
    if (matched[note.index]) continue;
    let best = -1;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < events.length; i += 1) {
      const event = events[i];
      if (used[i] || !inSliceWindow(event.atMs, cluster)) continue;
      const dist = Math.abs(event.atMs - cluster.startMs);
      if (dist < bestDist) {
        best = i;
        bestDist = dist;
      }
    }
    if (best < 0) continue;
    used[best] = true;
    matched[note.index] = true;
    out[note.index] = "wrong";
    eventStatus[best] = "wrong";
    assigned[best] = note.index;
  }
}
