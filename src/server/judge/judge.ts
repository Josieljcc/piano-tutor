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

type Cluster = {
  startMs: number;
  open: number;
  close: number;
  inclusive: boolean;
  notes: { index: number; midi: number }[];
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
  const out: Status[] = notes.map(() => "late");
  if (tempoBpm <= 0 || notes.length === 0) return out;

  const clusters = buildClusters(notes, tempoBpm);
  const used = events.map(() => false);
  const matched = notes.map(() => false);

  for (const cluster of clusters) {
    matchPitch(cluster, events, used, matched, out);
    matchWrong(cluster, events, used, matched, out);
  }

  return out;
}

function buildClusters(notes: SliceNote[], tempoBpm: number): Cluster[] {
  const order = notes
    .map((note, index) => ({ note, index }))
    .sort((a, b) => {
      if (a.note.startBeat !== b.note.startBeat) {
        return a.note.startBeat - b.note.startBeat;
      }
      if (a.note.midi !== b.note.midi) return a.note.midi - b.note.midi;
      return a.index - b.index;
    });

  const clusters: Cluster[] = [];
  for (const item of order) {
    const startMs = beatToMs(item.note.startBeat, tempoBpm);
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

function matchPitch(
  cluster: Cluster,
  events: SliceEvent[],
  used: boolean[],
  matched: boolean[],
  out: Status[],
): void {
  for (const note of cluster.notes) {
    let best = -1;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < events.length; i += 1) {
      const event = events[i];
      if (used[i] || event.midi !== note.midi || !inWindow(event.atMs, cluster)) {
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
  }
}

function matchWrong(
  cluster: Cluster,
  events: SliceEvent[],
  used: boolean[],
  matched: boolean[],
  out: Status[],
): void {
  for (const note of cluster.notes) {
    if (matched[note.index]) continue;
    let best = -1;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < events.length; i += 1) {
      const event = events[i];
      if (used[i] || !inWindow(event.atMs, cluster)) continue;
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
  }
}

function inWindow(atMs: number, cluster: Cluster): boolean {
  if (atMs < cluster.open) return false;
  return cluster.inclusive ? atMs <= cluster.close : atMs < cluster.close;
}

function beatToMs(beat: number, tempoBpm: number): number {
  return Math.round((beat * 60000) / tempoBpm);
}
