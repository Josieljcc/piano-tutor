# ADR 0002: Next.js as the local Node server

## Status

Accepted

## Context

The Bluetooth piano on this Windows 10 PC is invisible to WinMM and Web MIDI. The app needs a local process. The portfolio target is frontend and product-engineer work with AI, plus visible backend and Next.js.

## Decision

Use Next.js 16 App Router as a local Node server, not a static export. Keep one TypeScript judge, SQLite, and tutor tools in `src/server`. Piano and MIDI UI stay in Client Components. Bind to `127.0.0.1`. Use pnpm and Node 24.

## Consequences

One language for UI, judge, and agent tools. No Java, Go, Docker, or ZimaOS in the MVP.
