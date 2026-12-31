# ADR 0006: Review pipeline without the local tutor model

## Status

Accepted

## Context

The repository is public and meant to show agent workflow. CodeRabbit OSS covers public repositories for free, with manual review while the repo has fewer than 10 stars. The local 4B model is too small to review this code.

## Decision

CI is required. Before a pull request, the Cursor session runs Thermos: review plus code quality. On the pull request, keep the branch in draft while work moves, then comment `@coderabbitai review` if CodeRabbit is installed. The agent merges when required checks pass. The local 4B never reviews code. See ADR 0007.

## Consequences

Review does not depend on LM Studio. Pushes are batched so CodeRabbit rate limits stay usable.
