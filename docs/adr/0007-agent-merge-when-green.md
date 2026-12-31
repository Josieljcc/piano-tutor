# ADR 0007: Agent merges when checks pass

## Status

Accepted

## Context

Josiel asked for a more automatic loop. Manual merge after every green check was slowing the work. He still wants a warning when something fails or the plan changes.

## Decision

The agent may commit, push, open pull requests, and merge when required CI is green, Thermos is clean, and no unresolved review thread blocks the change. Pull requests stay small and reviewable so Josiel can inspect one if needed. See ADR 0008. Josiel is notified when a check fails or the plan changes.

## Consequences

`AGENTS.md` and the git rule no longer wait for a manual merge. The local 4B model still does not review code.
