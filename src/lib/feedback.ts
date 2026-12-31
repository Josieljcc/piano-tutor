import {
  SLICE_EARLY_MS,
  SLICE_LATE_TAIL_MS,
  type Status,
} from "../server/judge/rules";

export function keyClass(input: {
  midi: number;
  held: number[];
  lit?: number | null;
  judged?: Status | null;
}): string {
  const parts = ["key"];
  if (input.held.includes(input.midi)) parts.push("held");
  if (input.lit === input.midi) parts.push("lit");
  if (input.judged) parts.push(input.judged);
  return parts.join(" ");
}

export function staffInk(input: {
  current: boolean;
  status?: Status | null;
}): string {
  if (input.status === "wrong") return "#e07a7a";
  if (input.status === "late") return "#d3b07d";
  if (input.status === "correct" || input.current) return "#7dd3a7";
  return "currentColor";
}

type SliceNote = { midi: number; startBeat: number };
type SliceEvent = { midi: number; atMs: number };
type Cluster = {
  startMs: number;
  open: number;
  close: number;
  inclusive: boolean;
  notes: { index: number; midi: number }[];
};

export function sliceStaffStatuses(input: {
  notes: SliceNote[];
  results: Status[];
  events: SliceEvent[];
  playheadBeat: number | null;
  tempoBpm: number;
  running: boolean;
}): (Status | null)[] {
  const { notes, results, events, playheadBeat, tempoBpm, running } = input;
  if (results.length === 0) return notes.map(() => null);
  if (!running || playheadBeat == null) {
    return notes.map((_, index) => results[index] ?? null);
  }
  const nowMs = beatToMs(playheadBeat, tempoBpm);
  const clusters = buildClusters(notes, tempoBpm);
  return notes.map((note, index) => {
    const status = results[index] ?? null;
    if (status == null || status !== "late") return status;
    const cluster = clusters.find((item) =>
      item.notes.some((entry) => entry.index === index),
    );
    if (!cluster) return status;
    const matched = events.some(
      (event) => event.midi === note.midi && inWindow(event.atMs, cluster),
    );
    if (matched) return "late";
    return windowClosed(nowMs, cluster) ? "late" : null;
  });
}

export function sliceJudgedKeys(input: {
  notes: SliceNote[];
  events: SliceEvent[];
  results: Status[];
  tempoBpm: number;
}): { midi: number; status: Status }[] {
  const { notes, events, results, tempoBpm } = input;
  if (events.length === 0 || results.length === 0) return [];
  const clusters = buildClusters(notes, tempoBpm);
  const judged: { midi: number; status: Status }[] = [];
  for (const event of events) {
    const cluster = clusters.find((item) => inWindow(event.atMs, item));
    if (!cluster) continue;
    const written = cluster.notes.find((note) => note.midi === event.midi);
    const status = written ? (results[written.index] ?? "wrong") : "wrong";
    const existing = judged.find((item) => item.midi === event.midi);
    if (existing) existing.status = status;
    else judged.push({ midi: event.midi, status });
  }
  return judged;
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

function inWindow(atMs: number, cluster: Cluster): boolean {
  if (atMs < cluster.open) return false;
  return cluster.inclusive ? atMs <= cluster.close : atMs < cluster.close;
}

function windowClosed(nowMs: number, cluster: Cluster): boolean {
  return cluster.inclusive ? nowMs > cluster.close : nowMs >= cluster.close;
}

function beatToMs(beat: number, tempoBpm: number): number {
  return Math.round((beat * 60000) / tempoBpm);
}
