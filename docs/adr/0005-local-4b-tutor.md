# ADR 0005: One local 4B tutor, no cloud in the MVP

## Status

Accepted

## Context

The RTX 2060 has 6 GB VRAM. A 4B Q4 model fits. A 9B model does not. Laya is not a tutor. The interview demo runs on this PC. ZimaOS has no NVIDIA GPU.

## Decision

Use one local instruct model through LM Studio at `http://localhost:1234`. Prefer Qwen 4B Q4_K_M, or the most stable 4B Q4 in that class at download time. No cloud fallback. If LM Studio is down, practice still works.

## Consequences

The 4B model is a piano tutor only. It is not the code reviewer. CI does not need the GPU model. A mock tutor lands with the tutor runtime.
