import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { LESSONS, SLICES } from "./content";
import type { Status } from "./judge/rules";

export type ProgressRow = {
  id: string;
  attempts: number;
  bestScore: number;
  passed: boolean;
};

export type LastAttempt = {
  id: string;
  kind: "lesson" | "slice";
  results: Status[];
  score: number;
  passed: boolean;
  expected: number[];
  fromBar?: number;
  toBar?: number;
  tempoBpm?: number;
};

function dbPath(): string {
  return (
    process.env.PIANO_TUTOR_STORE ??
    resolve(process.cwd(), "data", "piano-tutor.db")
  );
}

let db: DatabaseSync | null = null;

function openDb(): DatabaseSync {
  if (db) return db;
  const path = dbPath();
  mkdirSync(dirname(path), { recursive: true });
  db = new DatabaseSync(path);
  db.exec(`
    CREATE TABLE IF NOT EXISTS progress (
      id TEXT PRIMARY KEY,
      attempts INTEGER NOT NULL,
      best_score REAL NOT NULL,
      passed INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS last_attempt (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      payload TEXT NOT NULL
    );
  `);
  return db;
}

export function readProgress(): Record<string, ProgressRow> {
  const rows = openDb()
    .prepare("SELECT id, attempts, best_score, passed FROM progress")
    .all() as {
    id: string;
    attempts: number;
    best_score: number;
    passed: number;
  }[];
  const out: Record<string, ProgressRow> = {};
  for (const row of rows) {
    out[row.id] = {
      id: row.id,
      attempts: row.attempts,
      bestScore: row.best_score,
      passed: row.passed === 1,
    };
  }
  return out;
}

export function saveLastAttempt(attempt: LastAttempt): void {
  openDb()
    .prepare(
      `INSERT INTO last_attempt (id, payload) VALUES (1, ?)
       ON CONFLICT(id) DO UPDATE SET payload = excluded.payload`,
    )
    .run(JSON.stringify(attempt));
}

export function readLastAttempt(): LastAttempt | null {
  const row = openDb()
    .prepare("SELECT payload FROM last_attempt WHERE id = 1")
    .get() as { payload: string } | undefined;
  if (!row) return null;
  return JSON.parse(row.payload) as LastAttempt;
}

export function saveAttempt(id: string, score: number, passed: boolean): ProgressRow {
  const current = readProgress()[id];
  const next: ProgressRow = {
    id,
    attempts: (current?.attempts ?? 0) + 1,
    bestScore: Math.max(current?.bestScore ?? 0, score),
    passed: Boolean(current?.passed || passed),
  };
  openDb()
    .prepare(
      `INSERT INTO progress (id, attempts, best_score, passed)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         attempts = excluded.attempts,
         best_score = excluded.best_score,
         passed = excluded.passed`,
    )
    .run(next.id, next.attempts, next.bestScore, next.passed ? 1 : 0);
  return next;
}

export function completedMap(kind: "lesson" | "slice"): Record<string, boolean> {
  const progress = readProgress();
  const ids = kind === "lesson" ? LESSONS.map((lesson) => lesson.id) : SLICES.map((slice) => slice.id);
  const out: Record<string, boolean> = {};
  for (const id of ids) {
    if (progress[id]?.passed) out[id] = true;
  }
  return out;
}
