# ADR 0003: Code judges notes, the tutor speaks after the phrase

## Status

Accepted

## Context

A 4B local model can explain and choose among closed options. It cannot be trusted to hear audio, invent theory, or decide whether a MIDI note is correct.

## Decision

The TypeScript judge owns correct, wrong, and late. During an open attempt the tutor is silent and judge feedback is instant. After the phrase the tutor may explain the judge JSON, ask a question, and propose a closed task schema.

## Consequences

Tutor tools cannot grade notes. Invalid task schemas are rejected in code. Prompt text is not a lock.
