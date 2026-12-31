# ADR 0004: Bluetooth MIDI through WinRT on Windows 10

## Status

Accepted

## Context

On this Windows 10 PC, WinMM lists no inputs for the Bluetooth piano. `Windows.Devices.Midi` exposes `MIDI Piano (Bluetooth MIDI IN)`. There is no .NET SDK installed. Framework `csc.exe` is present.

## Decision

Rewrite a small C# / WinRT listener in `native/midi-win` and compile it with Framework `csc.exe`. Do not install a .NET SDK for the MVP. USB pianos still use Web MIDI. The mouse keyboard remains the fallback.

## Consequences

The MVP supports this Windows 10 machine, Chrome, and Edge. Other operating systems stay out of scope.
