# ADR 0010: A lesson starts on the first correct key

## Status

Accepted

## Context

Josiel said lesson start was not explained. The published rule started the lesson clock when the note appeared. Opening a lesson then began a 7000 ms timeout before the player was ready. Judge-rule changes need an ADR.

## Decision

A lesson stays idle until the first correct key. That key counts as the first note and is correct. A wrong key while idle is ignored. After that first note, each later note starts the 3000 ms / 7000 ms clock when the note appears.

## Consequences

Waiting cannot make the first note late. Wrong idle keys never enter the judge. Spec, judge rule, and LessonClient follow this start rule. The 3000 ms and 7000 ms windows stay the same after a note is in play.
