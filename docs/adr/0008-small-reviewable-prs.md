# ADR 0008: Small pull requests Josiel can review

## Status

Accepted

## Context

Josiel asked for pull requests that stay small and reviewable. The practice-loop and tutor slices landed as large diffs. He still wants the automatic merge loop, and he wants to be able to review a change himself if needed.

## Decision

Each pull request covers one concern. The diff stays small enough for Josiel to read in one sitting. The pull request title and body are English and say what changed and how it was tested. Auto-merge still happens when CI is green, unless a review is blocking.

## Consequences

Later work splits judge, UI, MIDI, and tutor changes instead of shipping a whole slice in one pull request. ADR 0007 still allows merge when checks pass.
