# ADR 0001: Greenfield repo, LearnPiano as behavior reference

## Status

Accepted

## Context

LearnPiano already proves staff reading, a MIDI judge, Ode to Joy practice, and Bluetooth MIDI on this PC. It has no tutor, no agent contract, no CI, and no public remote. Copying it would import a finished v1 and a duplicated Go/TypeScript judge.

## Decision

Piano Tutor is a new repository. LearnPiano is a behavior reference only. No files are copied. The LearnPiano folder stays untouched.

## Consequences

Judge windows, lesson shape, and MIDI facts may be restated in this spec. Implementation is rewritten here.
