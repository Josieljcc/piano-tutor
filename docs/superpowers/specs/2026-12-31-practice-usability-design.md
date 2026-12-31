# Practice usability design

Date: 2026-12-31

Josiel asked for a usability revision: timing feels off, played-key feedback is weak, lesson start is unclear, and the screens should look more modern. This design keeps the judge in code, keeps the tutor silent during an attempt, and keeps default tempos at 60 BPM apart and 52 BPM together.

## Goals

- Make lesson start obvious: the lesson begins when the player plays the first correct key.
- Keep count-in, metronome, playhead, and MIDI capture on one clock.
- Show the played key and the judged note immediately.
- Make Practice, lesson, and slice screens clearer and more modern, still adult and calm.
- Widen the slice Correct window from 650 ms to 750 ms after the beat, with an ADR.

## Non-goals

- No change to default tempos.
- No change to the 75 percent pass mark.
- No change to lesson windows of 3000 ms and 7000 ms after a note is in play.
- No second piece, import, cloud model, or public deploy.
- The model still never marks a note correct, wrong, or late.

## Lesson start

A lesson opens idle. The staff shows the first note. The screen tells the player to play that key on the piano.

While the lesson is idle:

- A wrong key is ignored. It does not start the clock and it does not enter the judge.
- The played key still lights, so the player can see the piano respond.
- Listen still plays the current note.

The first correct key counts as the first lesson note. That attack is `correct`. The 3000 ms / 7000 ms clock does not run before this key, so waiting cannot make the first note late.

After the first note, each later note starts its clock when that note appears, as today. A wrong pitch is `wrong`. Silence by 7000 ms is `late`. Right pitch after 3000 ms is `late`.

This lesson-start rule needs ADR 0010. `docs/spec.md` Judge section and `.cursor/rules/judge.mdc` change with that ADR. The 3000 ms and 7000 ms windows stay the same after a note is in play.

Pitch drills that reuse the lesson client follow the same start rule.

## Slice timing

A slice still starts with Start, then a one-bar count-in. Default tempos stay 60 BPM hands apart and 52 BPM hands together. The tempo control stays adjustable from 32 to 140 and is easier to read.

Count-in, audible click, visual playhead, collection open, collection close, and MIDI capture share one `AudioContext` clock. MIDI `atMs` is `(ctx.currentTime - beatZeroAudio) * 1000`. The playhead moves every animation frame. Count-in shows 4, 3, 2, 1 and the playhead crosses the gutter before beat 0. The old 50 ms `setInterval` playhead goes away.

MIDI is still judged by attack time. The screen follows the pulse. It does not grade notes. Slice `Late` stays hidden until 750 ms after the note beat, matching the Correct window. Unplayed later notes stay uncolored until their window closes.

If the audible metronome is off, the playhead and the 4-3-2-1 count still run.

Slice windows after this design:

- Chord opens 200 ms before the beat.
- A non-last chord closes when the next chord opens.
- The last chord closes 1200 ms after its beat.
- Right pitch from the open until 750 ms after the beat is `correct`.
- Right pitch after 750 ms, while the window is still open, is `late`.
- A pitch that matches nothing in the chord is `wrong`.
- A written note with no key in the window is `late`.
- Extra wrong key does not erase a right key in the same chord.

This window change needs ADR 0009. `docs/spec.md`, `.cursor/rules/judge.mdc`, `src/server/judge/rules.ts`, judge tests, and the environment test that currently expects `650 ms after the beat` all change with that ADR.

## Screen and feedback

Practice uses a card grid. Slice cards stay in phrase order: right hand, left hand, then hands together. The next unfinished open lesson or slice is highlighted.

Lesson and slice share one practice room: staff on top, transport in the middle, large keyboard below.

Keyboard:

- The played key lights at once for mouse and MIDI, including note-off.
- Guided lessons still mark the expected key.
- After a judged attack, the played key also shows correct, late, or wrong.

Staff:

- The current lesson note stays highlighted.
- After a judged attack, the written note turns green, amber, or red for correct, late, or wrong.
- Slice notes receive the same colors as they are judged.
- The text `Playhead beat` is removed.
- During count-in the screen shows 4, 3, 2, 1.
- During a slice, Correct, Late, and Wrong sit with the judged note, not in a loose row of words.

Listen highlights the sounding note on the staff and keyboard.

Visual tone stays adult and calm. Dark theme remains the default. Light theme remains available. No points shop.

Animations stay short: key press, staff attack highlight, then judge color. The tutor stays silent while an attempt is open and speaks after the phrase.

## Architecture

One judge module remains the authority. `SLICE_CORRECT_AFTER_MS` becomes 750.

`LessonClient` gains an idle state. It ignores wrong keys until the first correct pitch, records that pitch as the first answer with elapsed time 0, then starts the existing per-note timers.

`SliceClient` schedules clicks, opens and closes collection, stamps MIDI `atMs`, and drives the playhead from `AudioContext.currentTime`.

`Keyboard` and `Staff` render held keys, expected keys, and judge colors. They do not judge.

`MidiProvider` continues to publish note on and note off. Practice screens subscribe to both so a key can light and then release.

## Errors

- If audio cannot start, the screen shows the error and does not open an attempt.
- If MIDI drops, the on-screen keyboard still works.
- If LM Studio is down, practice continues and the tutor panel says the model is unavailable.
- A failed save still shows that the attempt could not be saved.

## Testing

- Judge tests: right pitch at 750 ms is correct; right pitch after 750 ms is late.
- Environment test: spec and judge rule contain `750 ms after the beat`.
- Lesson start: wrong key while idle does not record an answer; first correct key records the first note as correct.
- Staff and keyboard tests cover played-key lighting and judge colors where those helpers are pure.
- Existing lint, typecheck, test, and eval stay required.

Browser checks: idle lesson waits; first correct key starts and counts; slice count-in playhead moves smoothly; played MIDI or mouse key lights; judged notes color on staff and keyboard.

## Pull requests

Each pull request covers one concern, in this order:

1. ADR 0009 and the 750 ms Correct window.
2. ADR 0010 and lesson start on the first correct key.
3. Shared pulse clock for count-in, click, playhead, and capture.
4. Played-key and staff judge feedback.
5. Modern layout for Practice, lesson, and slice.

Each pull request runs `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm eval`, then Thermos review and code-quality passes. Merge when CI is green and no blocking review remains.
