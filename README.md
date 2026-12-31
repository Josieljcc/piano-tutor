# Piano Tutor

Local piano practice app with a deterministic MIDI judge and a local tutor model.

The judge marks every note. The tutor never decides whether a note is correct. It stays quiet while you play, then explains the judge result, asks a question, and may propose the next allowed task.

## Status

Practice loop and local tutor: reading lessons, Ode to Joy slices, mouse keyboard, Web MIDI, the Windows Bluetooth bridge, and a post-phrase tutor panel.

## Requirements

- Windows 10
- Node.js 24
- pnpm 10
- Chrome or Edge
- Bluetooth piano named `MIDI Piano (Bluetooth MIDI IN)` for live practice
- LM Studio with one 4B Q4 instruct model for the tutor

The app binds to `127.0.0.1` only.

## Setup

```powershell
corepack enable
pnpm install
pnpm dev
```

Open `http://127.0.0.1:3000`.

```powershell
pnpm lint
pnpm typecheck
pnpm test
pnpm eval
pnpm build
```

If `corepack enable` cannot write to `C:\Program Files\nodejs`, enable shims in a user directory and put that directory on `PATH`.

## Docs

- Agent contract: [AGENTS.md](AGENTS.md)
- MVP spec: [docs/spec.md](docs/spec.md)
- Decisions: [docs/adr](docs/adr)

## License

MIT
