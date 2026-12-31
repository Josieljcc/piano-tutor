# Practice Usability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make lesson start, pulse, played-key feedback, and practice layout match the approved usability design.

**Architecture:** Keep one TypeScript judge. Widen the slice Correct window to 750 ms behind ADR 0009. Put lesson idle-start and pulse math in pure helpers so Vitest can lock the rules. Screens only render judge and MIDI state. Ship five one-concern pull requests.

**Tech Stack:** Next.js 16 App Router, TypeScript, Vitest, SVG staff, Web Audio, Web MIDI, Windows Bluetooth bridge.

## Global Constraints

- UI, tutor speech, docs, commits, and pull requests are English. Note names use scientific pitch: Middle C, C4, D4.
- Code judges MIDI. The model never marks a note correct, wrong, or late.
- The tutor is silent while an attempt is open. Judge feedback is instant. Tutor speech comes after the phrase.
- Bind the app to `127.0.0.1`.
- Default tempos stay 60 BPM hands apart and 52 BPM hands together, adjustable 32-140.
- Lesson windows stay 3000 ms correct and 7000 ms late after a note is in play.
- Slice early window stays 200 ms. Last chord still closes 1200 ms after its beat.
- Pass mark stays at least 75 percent correct.
- Do not change judge windows without an ADR.
- Work on a branch. Do not push to `main`. Do not force-push.
- Each pull request covers one concern.
- Before review run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm eval`.
- Before a pull request run Thermos review and code-quality passes in this Cursor session.
- Do not use the local 4B model for code review.
- Spec: `docs/superpowers/specs/2026-12-31-practice-usability-design.md`.

## File map

- Create: `docs/adr/0009-slice-correct-750.md` — records the 750 ms Correct window.
- Create: `docs/adr/0010-lesson-start-first-key.md` — records idle lesson start.
- Modify: `src/server/judge/rules.ts` — `SLICE_CORRECT_AFTER_MS = 750`.
- Modify: `docs/spec.md`, `.cursor/rules/judge.mdc`, `tests/judge.test.ts`, `tests/environment.test.ts`, `src/components/SliceClient.tsx`.
- Create: `src/lib/lessonStart.ts` — idle lesson key handling.
- Create: `tests/lesson-start.test.ts`.
- Modify: `src/components/LessonClient.tsx` — wait for the first correct key.
- Create: `src/lib/pulse.ts` — beat, count-in label, and MIDI origin math.
- Create: `tests/pulse.test.ts`.
- Modify: `src/lib/audio.ts` — schedule clicks on the audio clock.
- Modify: `src/components/SliceClient.tsx` — hide Late until 750 ms; later, audio clock, rAF playhead, count-in 4-3-2-1.
- Create: `src/lib/feedback.ts` — key and staff class names from held notes and judge status.
- Create: `src/lib/heldNotes.ts` — hold and release MIDI numbers.
- Create: `tests/feedback.test.ts`.
- Modify: `src/components/Keyboard.tsx`, `src/components/Staff.tsx`, `src/components/LessonClient.tsx`, `src/components/SliceClient.tsx`.
- Modify: `src/app/globals.css`, `src/app/page.tsx`, lesson and slice clients — modern practice layout.

---

### Task 1: ADR 0009 and the 750 ms Correct window

**Files:**
- Create: `docs/adr/0009-slice-correct-750.md`
- Modify: `src/server/judge/rules.ts`
- Modify: `docs/spec.md`
- Modify: `.cursor/rules/judge.mdc`
- Modify: `tests/judge.test.ts`
- Modify: `tests/environment.test.ts`
- Modify: `src/components/SliceClient.tsx`

**Interfaces:**
- Consumes: current `SLICE_CORRECT_AFTER_MS = 650`
- Produces: `SLICE_CORRECT_AFTER_MS = 750`. Catalog route already publishes this constant. SliceClient hides Late until `SLICE_CORRECT_AFTER_MS` after the note beat.

- [ ] **Step 1: Write the failing tests**

In `tests/judge.test.ts` replace the 650 ms late test and add a 750 ms correct test:

```ts
  it("marks a right pitch at 750 ms correct", () => {
    expect(judgeSlice(notes, [{ midi: 64, atMs: 750 }], 60)[0]).toBe("correct");
  });

  it("marks a right pitch after 750 ms late", () => {
    expect(judgeSlice(notes, [{ midi: 64, atMs: 751 }], 60)[0]).toBe("late");
  });
```

In `tests/environment.test.ts` change the spec assertion and add the judge rule:

```ts
    expect(spec).toContain("750 ms after the beat");
    expect(judgeRule).toContain("750 ms after the beat");
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm test tests/judge.test.ts tests/environment.test.ts`

Expected: FAIL because 750 ms is still late and the spec still says 650 ms.

- [ ] **Step 3: Write ADR 0009 and update the window**

Create `docs/adr/0009-slice-correct-750.md`:

```md
# ADR 0009: Slice Correct window is 750 ms after the beat

## Status

Accepted

## Context

Josiel reported that slice notes felt late even when the attack seemed on time. The published Correct window ended 650 ms after the beat. Bluetooth MIDI and a jumpy playhead made that window feel tight. Judge windows change only with an ADR.

## Decision

A right pitch from the chord open until 750 ms after the beat is correct. A right pitch after 750 ms, while the window is still open, is late. Early open stays 200 ms. The last chord still closes 1200 ms after its beat. Lesson windows stay 3000 ms and 7000 ms.

## Consequences

`SLICE_CORRECT_AFTER_MS` is 750. Spec, judge rule, and tests name 750 ms. Later visual pulse work does not change this number again without a new ADR.
```

Set `src/server/judge/rules.ts`:

```ts
export const SLICE_CORRECT_AFTER_MS = 750;
```

In `docs/spec.md` replace both 650 ms lines with 750 ms.

In `.cursor/rules/judge.mdc` replace `650 ms` with `750 ms`.

In `src/components/SliceClient.tsx` import `SLICE_CORRECT_AFTER_MS` and replace the Late hide check:

```ts
            (playhead ?? -1) <
            startBeat + SLICE_CORRECT_AFTER_MS / (60000 / tempo)
```

- [ ] **Step 4: Run the required checks**

Run: `pnpm lint`

Run: `pnpm typecheck`

Run: `pnpm test`

Run: `pnpm eval`

Expected: all pass.

- [ ] **Step 5: Commit and open the pull request**

```bash
git checkout main
git pull
git checkout -b feat/slice-correct-750
git add docs/adr/0009-slice-correct-750.md src/server/judge/rules.ts docs/spec.md .cursor/rules/judge.mdc tests/judge.test.ts tests/environment.test.ts src/components/SliceClient.tsx
git commit -m "Widen the slice Correct window to 750 ms after the beat."
```

Then Thermos, draft PR, CI, merge when green.

---

### Task 2: Lesson start on the first correct key

**Files:**
- Create: `docs/adr/0010-lesson-start-first-key.md`
- Create: `src/lib/lessonStart.ts`
- Create: `tests/lesson-start.test.ts`
- Modify: `src/components/LessonClient.tsx`
- Modify: `docs/spec.md`
- Modify: `.cursor/rules/judge.mdc`

**Interfaces:**
- Consumes: lesson `steps[0]` as the first expected MIDI number
- Produces:

```ts
export type IdleLessonResult = "ignore" | "start";

export function idleLessonKey(
  expectedMidi: number,
  playedMidi: number,
): IdleLessonResult;
```

- [ ] **Step 1: Write the failing test**

Create `tests/lesson-start.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { idleLessonKey } from "../src/lib/lessonStart";

describe("idle lesson start", () => {
  it("ignores a wrong key while the lesson is idle", () => {
    expect(idleLessonKey(60, 62)).toBe("ignore");
  });

  it("starts on the first correct key", () => {
    expect(idleLessonKey(60, 60)).toBe("start");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test tests/lesson-start.test.ts`

Expected: FAIL with cannot find module `lessonStart`.

- [ ] **Step 3: Write the helper and wire LessonClient**

Create `src/lib/lessonStart.ts`:

```ts
export type IdleLessonResult = "ignore" | "start";

export function idleLessonKey(
  expectedMidi: number,
  playedMidi: number,
): IdleLessonResult {
  return playedMidi === expectedMidi ? "start" : "ignore";
}
```

In `LessonClient`:

- Add `const [armed, setArmed] = useState(false);` and `const armedRef = useRef(false);`
- Do not start the 7000 ms timeout while `armedRef.current` is false.
- In `play(note)`: if `!armedRef.current`, call `idleLessonKey(lesson.steps[0], note)`. On `"ignore"`, still play the tone and return. On `"start"`, set `armedRef.current = true`, `setArmed(true)`, and `record({ kind: "note", midi: note, elapsedMs: 0 })`. MIDI callbacks must read `armedRef`, not the React state closure.
- Browser check must include a MIDI or repeated-note path after the first key, not only the first mouse click.
- Show: `Play Middle C on the piano to start.` using `noteName(current)`.
- After armed, keep the current per-note clock.
- Listen still works while idle.
- Pitch drills use the same client, so they get the same start rule.

Create `docs/adr/0010-lesson-start-first-key.md` stating: a lesson stays idle until the first correct key; that key counts as the first note and is correct; a wrong key while idle is ignored; after that, the 3000 ms / 7000 ms windows start when each later note appears.

In `docs/spec.md` reading path, add: `A lesson stays idle until the first correct key. That key counts as the first note. A wrong key while idle is ignored.`

In `docs/spec.md` Judge, replace `Lesson, one note at a time, clock starts when the note appears:` with `Lesson, one note at a time. The first note is judged when the first correct key arrives. After that, the clock starts when the note appears:`

In `.cursor/rules/judge.mdc` replace the lesson line with: `Lesson: idle until the first correct key, which counts as the first correct note; after that, right pitch within 3000 ms is correct; later is late; other pitch is wrong; silence by 7000 ms is late.`

- [ ] **Step 4: Run the required checks**

Run: `pnpm lint`

Run: `pnpm typecheck`

Run: `pnpm test`

Run: `pnpm eval`

Expected: all pass.

- [ ] **Step 5: Browser check**

Open `http://127.0.0.1:3000/lesson/middle-c`. Confirm the start sentence. Click D4: no result word. Click Middle C: first result is Correct and the second Middle C appears.

- [ ] **Step 6: Commit and open the pull request**

```bash
git checkout main
git pull
git checkout -b feat/lesson-start-key
git add docs/adr/0010-lesson-start-first-key.md src/lib/lessonStart.ts tests/lesson-start.test.ts src/components/LessonClient.tsx docs/spec.md .cursor/rules/judge.mdc
git commit -m "Start a lesson on the first correct piano key."
```

Then Thermos, draft PR, CI, merge when green.

---

### Task 3: Shared pulse clock

**Files:**
- Create: `src/lib/pulse.ts`
- Create: `tests/pulse.test.ts`
- Modify: `src/lib/audio.ts`
- Modify: `src/components/SliceClient.tsx`

**Interfaces:**
- Consumes: `COUNT_IN_BEATS` from `src/lib/staff.ts`, tempo BPM
- Produces:

```ts
export function beatMs(tempoBpm: number): number;
export function beatFromElapsed(elapsedMs: number, tempoBpm: number): number;
export function countInNumber(beat: number): 1 | 2 | 3 | 4 | null;
export function midiAtMs(nowAudio: number, beatZeroAudio: number): number;
```

- [ ] **Step 1: Write the failing test**

Create `tests/pulse.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  beatFromElapsed,
  beatMs,
  countInNumber,
  midiAtMs,
} from "../src/lib/pulse";

describe("pulse clock", () => {
  it("turns tempo into a beat length", () => {
    expect(beatMs(60)).toBe(1000);
    expect(beatMs(52)).toBeCloseTo(1153.846, 3);
  });

  it("maps elapsed time onto beats", () => {
    expect(beatFromElapsed(0, 60)).toBe(0);
    expect(beatFromElapsed(500, 60)).toBe(0.5);
  });

  it("shows 4 3 2 1 during count-in and nothing after beat 0", () => {
    expect(countInNumber(-4)).toBe(4);
    expect(countInNumber(-3.2)).toBe(4);
    expect(countInNumber(-3)).toBe(3);
    expect(countInNumber(-0.1)).toBe(1);
    expect(countInNumber(0)).toBeNull();
  });

  it("measures MIDI attacks from beat zero on the audio clock", () => {
    expect(midiAtMs(1.5, 1.0)).toBe(500);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test tests/pulse.test.ts`

Expected: FAIL with cannot find module `pulse`.

- [ ] **Step 3: Write pulse helpers and audio scheduling**

Create `src/lib/pulse.ts`:

```ts
export function beatMs(tempoBpm: number): number {
  return 60000 / tempoBpm;
}

export function beatFromElapsed(elapsedMs: number, tempoBpm: number): number {
  return elapsedMs / beatMs(tempoBpm);
}

export function countInNumber(beat: number): 1 | 2 | 3 | 4 | null {
  if (beat >= 0 || beat < -4) return null;
  return Math.ceil(-beat) as 1 | 2 | 3 | 4;
}

export function midiAtMs(nowAudio: number, beatZeroAudio: number): number {
  return (nowAudio - beatZeroAudio) * 1000;
}
```

In `src/lib/audio.ts` replace `click` with:

```ts
export function click(
  ctx: AudioContext,
  accent: boolean,
  when = ctx.currentTime,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = accent ? 880 : 620;
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(accent ? 0.06 : 0.03, when + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.07);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(when);
  osc.stop(when + 0.08);
}
```

Replace `runTimedSlice` with one audio-clock loop. Delete the count-in `wait()` steps, `startAt`, the 50 ms `setInterval`, and every `Date.now()` stamp.

- Record `const origin = ctx.currentTime`.
- Count-in beat `i` starts at `origin + i * beatMs(tempo) / 1000`.
- Beat 0 audio time is `origin + 4 * beatMs(tempo) / 1000`. Store it in `beatZeroAudio` and in `beatZeroAudioRef`.
- Schedule every audible click with `click(ctx, accent, when)`.
- Drive `playhead` with `requestAnimationFrame`: `beatFromElapsed((ctx.currentTime - origin) * 1000, tempo) - 4`.
- Open collection when `ctx.currentTime >= beatZeroAudio - SLICE_EARLY_MS / 1000`.
- Close collection when `ctx.currentTime >= beatZeroAudio + endMs / 1000`. Wait for the end by polling `ctx.currentTime` or by one timeout equal to the remaining audio time, then confirm against `ctx.currentTime`.
- In `play()`, stamp MIDI with `midiAtMs(audio.current.currentTime, beatZeroAudioRef.current)`.
- Remove the `Playhead beat` paragraph. Show `countInNumber(playhead)` while it is not null.
- If audio cannot start, set `The sound could not start.` and do not collect.

Listen should also highlight later; this task only fixes the clock.

- [ ] **Step 4: Run the required checks**

Run: `pnpm lint`

Run: `pnpm typecheck`

Run: `pnpm test`

Run: `pnpm eval`

Expected: all pass.

- [ ] **Step 5: Browser check**

Open `http://127.0.0.1:3000/slice/ode-ht-1`. Press Start. Confirm 4, 3, 2, 1 and a playhead that moves through the count-in gutter without jumping by whole beats.

- [ ] **Step 6: Commit and open the pull request**

```bash
git checkout main
git pull
git checkout -b feat/shared-pulse-clock
git add src/lib/pulse.ts tests/pulse.test.ts src/lib/audio.ts src/components/SliceClient.tsx
git commit -m "Drive count-in, click, playhead, and MIDI from one audio clock."
```

Then Thermos, draft PR, CI, merge when green.

---

### Task 4: Played-key and staff judge feedback

**Files:**
- Create: `src/lib/feedback.ts`
- Create: `src/lib/heldNotes.ts`
- Create: `tests/feedback.test.ts`
- Modify: `src/components/Keyboard.tsx`
- Modify: `src/components/Staff.tsx`
- Modify: `src/components/LessonClient.tsx`
- Modify: `src/components/SliceClient.tsx`
- Modify: `src/app/globals.css`

**Interfaces:**
- Consumes: `Status` from `src/server/judge/rules.ts`
- Produces:

```ts
export function keyClass(input: {
  midi: number;
  held: number[];
  lit?: number | null;
  judged?: Status | null;
}): string;

export function staffInk(input: {
  current: boolean;
  status?: Status | null;
}): string;
```

- [ ] **Step 1: Write the failing test**

Create `tests/feedback.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { keyClass, staffInk } from "../src/lib/feedback";

describe("played-key feedback", () => {
  it("marks a held key", () => {
    expect(keyClass({ midi: 60, held: [60] })).toContain("held");
  });

  it("marks the guided key", () => {
    expect(keyClass({ midi: 60, held: [], lit: 60 })).toContain("lit");
  });

  it("marks a judged key", () => {
    expect(keyClass({ midi: 64, held: [], judged: "late" })).toContain("late");
  });
});

describe("staff ink", () => {
  it("highlights the current note", () => {
    expect(staffInk({ current: true })).toBe("#7dd3a7");
  });

  it("colors judged notes", () => {
    expect(staffInk({ current: false, status: "correct" })).toBe("#7dd3a7");
    expect(staffInk({ current: false, status: "late" })).toBe("#d3b07d");
    expect(staffInk({ current: false, status: "wrong" })).toBe("#e07a7a");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test tests/feedback.test.ts`

Expected: FAIL with cannot find module `feedback`.

- [ ] **Step 3: Write helpers and wire keyboard and staff**

Create `src/lib/feedback.ts`:

```ts
import type { Status } from "@/server/judge/rules";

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
```

`Keyboard` props become:

```ts
{
  onNote: (midi: number) => void;
  onRelease?: (midi: number) => void;
  lit?: number | null;
  held?: number[];
  judged?: { midi: number; status: Status }[];
}
```

Use `keyClass` and keep `white` / `black` in the class list.

`Staff` accepts `statuses?: (Status | null)[]` aligned with `notes`. Color each note with `staffInk`.

Create `src/lib/heldNotes.ts` with `holdNote(held, midi)` and `releaseNote(held, midi)`. `LessonClient` and `SliceClient` update held notes on MIDI note-on, MIDI note-off, mouse down, and mouse up. Drop `onClick` so a mouse press records one attack. Hold and release run even while a lesson is idle.

Pass `judged` as an array so a hands-together chord can color every attacked key. `keyClass` uses the matching midi entry.

Lesson staff: after a judged attack, keep that judged note on the staff with its judge color for 400 ms, ignore extra keys during that flash, then show the next target note. Do not paint the next unread note with the previous verdict.

Slice staff statuses: for each note, if the window is still open and the result is `late` with no matching attack yet, pass `null` so the note stays uncolored. After the window closes, pass the judge status. Remove the loose Correct/Late/Wrong word row. Staff colors are the per-note verdict.

Listen sets `held` and the staff current note to the sounding MIDI for the tone duration, then clears them.

Add CSS:

```css
.key.held { transform: translateY(2px); filter: brightness(0.92); }
.key.correct { outline: 3px solid var(--accent); }
.key.late { outline: 3px solid #d3b07d; }
.key.wrong { outline: 3px solid var(--danger); }
```

- [ ] **Step 4: Run the required checks**

Run: `pnpm lint`

Run: `pnpm typecheck`

Run: `pnpm test`

Run: `pnpm eval`

Expected: all pass.

- [ ] **Step 5: Browser check**

On Middle C, press a key and confirm it lights. After the first correct key, confirm the staff note and key show Correct. On a slice, confirm judged notes change color.

- [ ] **Step 6: Commit and open the pull request**

```bash
git checkout main
git pull
git checkout -b feat/played-key-feedback
git add src/lib/feedback.ts src/lib/heldNotes.ts tests/feedback.test.ts src/components/Keyboard.tsx src/components/Staff.tsx src/components/LessonClient.tsx src/components/SliceClient.tsx src/app/globals.css
git commit -m "Light played keys and color judged notes on the staff."
```

Then Thermos, draft PR, CI, merge when green.

---

### Task 5: Modern practice layout

**Files:**
- Modify: `src/app/globals.css`
- Modify: `src/app/page.tsx`
- Modify: `src/components/LessonClient.tsx`
- Modify: `src/components/SliceClient.tsx`
- Modify: `src/components/Keyboard.tsx`

**Interfaces:**
- Consumes: catalog `open` and `passed` flags from `catalogProgress`
- Produces: highlighted next unfinished open card; shared practice-room layout classes `room`, `transport`, `tempo`

- [ ] **Step 1: Write a failing layout assertion**

Add to `tests/environment.test.ts`:

```ts
  it("keeps the practice room layout classes", () => {
    const css = read("src/app/globals.css");
    expect(css).toContain(".grid.cards");
    expect(css).toContain(".card.next");
    expect(css).toContain(".room");
    expect(css).toContain(".keyboard");
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test tests/environment.test.ts`

Expected: FAIL because `.grid.cards` is missing.

- [ ] **Step 3: Restyle Practice and the practice room**

In `src/app/page.tsx`:

- Use `className="grid cards"` on both grids.
- Compute the next unfinished open lesson, else the next unfinished open slice.
- Add `next` to that card class.

In lesson and slice clients, wrap content in `<section className="room">` with staff, a `transport` row, and the keyboard.

Slice transport keeps Tempo, Audible metronome, Listen, and Start. Make Start the primary button. Show tempo as `60 BPM`.

CSS requirements:

```css
.grid.cards { grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); }
.card.next { outline: 2px solid var(--accent); }
.room { display: grid; gap: 16px; }
.transport { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
.keyboard { width: min(100%, 720px); height: 168px; }
.key.white { width: 48px; height: 168px; }
.key.black { width: 28px; height: 104px; }
button.primary { background: var(--accent); color: #102016; }
```

Keep dark theme default, light theme available, adult calm tone, no points shop.

Update both white-key `index * 36` and black-key `left * 36 - 10` to the 48 px white-key grid. Black keys sit at `left * 48 - 14`.

- [ ] **Step 4: Run the required checks**

Run: `pnpm lint`

Run: `pnpm typecheck`

Run: `pnpm test`

Run: `pnpm eval`

Expected: all pass.

- [ ] **Step 5: Browser check**

Open Practice, Middle C, and Hands together phrase 1 at desktop width. Confirm the card grid, highlighted next step, larger keyboard, and Start as the main action. Resize near 800 px and confirm the transport wraps without covering the staff.

- [ ] **Step 6: Commit and open the pull request**

```bash
git checkout main
git pull
git checkout -b feat/practice-layout
git add src/app/globals.css src/app/page.tsx src/components/LessonClient.tsx src/components/SliceClient.tsx tests/environment.test.ts src/components/Keyboard.tsx
git commit -m "Give Practice and the practice room a clearer modern layout."
```

Then Thermos, draft PR, CI, merge when green.

---

## Self-review

- Lesson idle start, first-key-as-first-note, ignored wrong keys, ADR 0010, spec Judge sentence: Task 2.
- Shared audio clock for click, playhead, collection, and MIDI `atMs`; rAF playhead; count-in 4-3-2-1; remove Playhead beat: Task 3.
- 750 ms window, ADR 0009, and SliceClient Late hide using that window: Task 1.
- Played-key light, staff colors, hidden premature Late, Listen highlight: Task 4.
- Modern layout, card grid, highlighted next step, larger keyboard: Task 5.
- Default tempos unchanged: Global Constraints.
- Tutor silence unchanged: no tutor task edits.
- No placeholders remain.
- Helper names stay `idleLessonKey`, `countInNumber`, `midiAtMs`, `keyClass`, `staffInk` across tasks.
