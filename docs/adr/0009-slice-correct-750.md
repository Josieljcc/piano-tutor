# ADR 0009: Slice Correct window is 750 ms after the beat

## Status

Accepted

## Context

Josiel reported that slice notes felt late even when the attack seemed on time. The published Correct window ended 650 ms after the beat. Bluetooth MIDI and a jumpy playhead made that window feel tight. Judge windows change only with an ADR.

## Decision

A right pitch from the chord open until 750 ms after the beat is correct. A right pitch after 750 ms, while the window is still open, is late. Early open stays 200 ms. The last chord still closes 1200 ms after its beat. Lesson windows stay 3000 ms and 7000 ms.

## Consequences

`SLICE_CORRECT_AFTER_MS` is 750. Spec, judge rule, and tests name 750 ms. Later visual pulse work does not change this number again without a new ADR.
