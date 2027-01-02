# ADR 0011: Lesson time bar and repair after a wrong key

## Status

Accepted

## Context

Josiel asked to implement the useful practice gaps. Lessons judged each note, then advanced after a short flash. The player could not see the 3000 ms and 7000 ms windows, and a wrong key moved on before the expected key was found. Judge windows stay 3000 ms and 7000 ms. Flow changes that alter when the next lesson clock starts need an ADR.

## Decision

After a lesson has started, each later note shows a time bar for the 3000 ms correct window and the 7000 ms late window. A wrong pitch still counts as wrong. The lesson then stays on that note until the player plays the expected key. Repair keys are not judged again. The next note clock starts after that repair.

## Consequences

The judge still owns correct, wrong, and late. Waiting cannot make the first idle note late. A wrong idle key is still ignored. Spec, lesson clock, and LessonClient follow this repair rule. The 3000 ms and 7000 ms windows stay the same.
