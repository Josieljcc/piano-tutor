# Piano Tutor agent contract

Read this file before changing the repository. Product behavior lives in `docs/spec.md`. Architecture decisions live in `docs/adr/`.

## Product

Piano Tutor is a greenfield local app. `C:\Users\Josiel\learnPiano` is a behavior reference only. Do not edit that folder. Do not copy files from it.

The first user is Josiel, on this Windows 10 PC, with the Bluetooth piano `MIDI Piano (Bluetooth MIDI IN)`.

UI, tutor speech, docs, commits, and pull requests are English. Note names use scientific pitch: Middle C, C4, D4.

## Hard rules

- Code judges MIDI. The model never marks a note correct, wrong, or late.
- The tutor is silent while an attempt is open. Judge feedback is instant. Tutor speech comes after the phrase.
- The 4B local model does not hear audio, invent theory, write JSX, or write MusicXML.
- `propose_task` accepts only a closed schema. The app renders the task.
- No cloud model, Java, Go, Docker, ZimaOS, public deploy, or file import in the MVP.
- Bind the app to `127.0.0.1`.
- Do not commit secrets, `.env`, or Hotmart code.

## Stack

- Node 24, pnpm, Next.js 16 App Router as a local Node server
- TypeScript end to end, one judge module, SQLite, Vitest
- Bluetooth MIDI bridge in C# / WinRT, compiled with Framework `csc.exe`
- Custom SVG staff, browser synth, Chrome or Edge

## Tutor tools

Allowed: `get_last_attempt`, `get_weak_spots`, `get_progress`, `list_allowed_tasks`, `propose_task`.

Forbidden: grading tools, score editing, filesystem tools, network beyond `http://localhost:1234`.

If LM Studio is down, the app and judge still run. The tutor panel reports that the model is unavailable.

## Workflow

1. Read the spec slice and relevant ADRs.
2. Work on a branch. Do not push to `main`. Do not force-push.
3. Keep each pull request small and reviewable: one concern, a readable diff, and a short English summary Josiel can review if needed.
4. Commit and continue planned work without waiting for a new prompt.
5. Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm eval`.
6. Before a pull request, run Thermos: both the review pass and the code-quality pass, in this Cursor session. Do not use the local 4B model for code review.
7. Open the pull request as a draft while work is in progress. When it is ready, comment `@coderabbitai review` if CodeRabbit is installed.
8. Merge when required CI is green and no blocking review remains. Notify Josiel only if a check fails or the plan changes.

The first pull request is environment only: this contract, rules, spec, ADRs, CI, and README. No piano screen.

## Out of bounds

- Changing judge windows without an ADR
- Loosening tutor locks
- Adding a second bundled piece or copyrighted music
- Installing a .NET SDK for the MVP bridge
- Using LearnPiano as a dependency
