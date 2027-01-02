# Piano Tutor MVP spec

## Goal

A local Windows app for one player: read a short staff path, practice the eight-bar Ode to Joy theme, get instant deterministic feedback, then hear a local tutor after the phrase.

Practice and portfolio share the same weight. If a week can ship only one thing, ship the practice loop first.

## Supported setup

- Windows 10
- Chrome or Edge
- Loopback only: `127.0.0.1`
- Inputs: Bluetooth `MIDI Piano (Bluetooth MIDI IN)`, on-screen mouse keyboard C3-C5, Web MIDI USB when the browser lists the device

## Language

English UI and English tutor speech. Scientific pitch names. The judge uses MIDI numbers.

## Reading path

Five short lessons, 75 percent on time to pass:

1. Middle C, treble, name and key shown. MIDI 60 four times.
2. D4 and E4, treble, name and key shown. 62, 64, 62, 60.
3. F4 and G4, treble, name shown. 65, 67, 65, 64.
4. Treble clef, no note names. 64, 67, 60, 65, 62, 67, 64, 60.
5. Bass clef, name and key shown. 48, 55, 48, 55.

Lesson N opens after lesson N-1 is passed. Passing never locks a lesson again.

A lesson stays idle until the first correct key. That key counts as the first note. A wrong key while idle is ignored. After the lesson starts, a time bar shows the 3000 ms and 7000 ms windows. A wrong pitch still counts as wrong, then the lesson waits for the expected key.

## Piece

Beethoven, Ode to Joy, famous theme, eight bars, no repeat.

Right hand:

```
E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4 D4 D4
E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4 C4 C4
```

Left hand, one note per bar: C3 G3 C3 G3 C3 G3 C3 C3.

Two-bar slices follow each phrase: right hand, left hand, then hands together. After phrase 4 comes the full score.

Default tempos: 60 BPM hands apart, 52 BPM hands together, adjustable 32-140. Each slice remembers its tempo on this computer.

Each two-bar phrase opens in order: right hand, then left hand, then hands together. The next phrase opens after hands together on the current phrase. Right-hand slices also need the treble-clef lesson. Left-hand slices also need the bass-clef lesson. The full score opens after hands together on phrase 4. Passing never locks a slice again.

## Judge

The server is the authority. The browser may color notes with the same published rules.

Lesson, one note at a time. The first note is judged when the first correct key arrives. After that, the clock starts when the note appears:

- Right pitch within 3000 ms: correct
- Right pitch later: late
- Any other pitch: wrong, then wait for the expected key
- Silence by 7000 ms: late

Song slice, attack only, duration is not judged:

- Count-in is one bar
- Internal pulse always runs
- Audible metronome is optional, default on
- If the click is off, a visual playhead keeps the pulse
- Chord opens 200 ms before the beat
- A non-last chord closes when the next chord opens
- The last chord closes 1200 ms after its beat
- Right pitch from the open until 750 ms after the beat: correct
- Right pitch after 750 ms, while the window is still open: late
- A pitch that matches nothing in the chord: wrong
- A written note with no key in the window: late
- Extra wrong key does not erase a right key in the same chord

A run passes when correct notes are at least 75 percent of graded notes.

Window changes need an ADR.

## Sound and staff

Custom SVG staff. Browser-synthesized piano for listen, mouse, and key feedback. No recorded samples. The model never hears audio.

Adult, calm tone. Dark theme by default, light theme available. No points shop.

## Tutor

Local LM Studio, OpenAI-compatible API at `http://localhost:1234`. One 4B Q4 instruct model.

The tutor speaks only after the phrase, in English, from judge JSON and current exercise facts.

Tools: `get_last_attempt`, `get_weak_spots`, `get_progress`, `list_allowed_tasks`, `propose_task`.

Adaptive drills stay inside closed templates: isolate a pitch, loop weak bars, change hand, slow the tempo. The UI renders the schema.

If LM Studio is down, practice continues and the tutor panel says the model is unavailable.

## Out of MVP

MIDI, MusicXML, PDF, or PNG import. Accounts. Public URL. Cloud tutor. Second piece. Copyrighted music. Java. Go. Docker. ZimaOS.

## Demo

Live on this PC. Remote interview uses a 3-5 minute video plus this repository.
