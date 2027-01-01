import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export type MidiLiveEvent = {
  kind: "ready" | "note" | "fail";
  name?: string;
  midi?: number;
  on?: boolean;
  error?: string;
};

type Listener = (event: MidiLiveEvent) => void;

const listeners = new Set<Listener>();
let child: ChildProcess | null = null;
let lastReady: MidiLiveEvent | null = null;
let opening: Promise<MidiLiveEvent> | null = null;

function listenerDir(): string {
  return join(tmpdir(), "piano-tutor-midi");
}

function listenerPidPath(): string {
  return join(listenerDir(), "listen.pid");
}

function listenerExePath(): string {
  return join(listenerDir(), "listen.exe");
}

function staleListenerPids(): number[] {
  const expected = listenerExePath().toLowerCase();
  try {
    const out = execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-Command",
        "Get-Process -Name listen -ErrorAction SilentlyContinue | ForEach-Object { \"$($_.Id)`t$($_.Path)\" }",
      ],
      { encoding: "utf8", windowsHide: true },
    );
    return out
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .flatMap((line) => {
        const [id, path] = line.split("\t");
        const pid = Number(id);
        if (!Number.isInteger(pid) || pid <= 0) return [];
        return path?.toLowerCase() === expected ? [pid] : [];
      });
  } catch {
    return [];
  }
}

async function waitForExit(pid: number): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < 2000) {
    try {
      process.kill(pid, 0);
    } catch {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

async function stopStaleListeners(): Promise<void> {
  for (const pid of staleListenerPids()) {
    try {
      process.kill(pid);
      await waitForExit(pid);
    } catch {
      // The previous listener is already gone.
    }
  }
  try {
    unlinkSync(listenerPidPath());
  } catch {
    // The pid file can disappear with the process.
  }
}

function emit(event: MidiLiveEvent): void {
  if (event.kind === "ready") lastReady = event;
  for (const listener of listeners) listener(event);
}

function cscPath(): string {
  const root = process.env.SystemRoot ?? "C:\\Windows";
  const x64 = join(root, "Microsoft.NET", "Framework64", "v4.0.30319", "csc.exe");
  if (existsSync(x64)) return x64;
  return join(root, "Microsoft.NET", "Framework", "v4.0.30319", "csc.exe");
}

async function compileListener(): Promise<string> {
  const dir = listenerDir();
  mkdirSync(dir, { recursive: true });
  const source = join(process.cwd(), "native", "midi-win", "listen.cs");
  const csPath = join(dir, "listen.cs");
  const exePath = join(dir, "listen.exe");
  const sourceText = readFileSync(source);
  if (
    existsSync(exePath) &&
    existsSync(csPath) &&
    readFileSync(csPath).equals(sourceText) &&
    statSync(exePath).mtimeMs >= statSync(csPath).mtimeMs
  ) {
    return exePath;
  }
  writeFileSync(csPath, sourceText);
  const root = process.env.SystemRoot ?? "C:\\Windows";
  const framework = join(root, "Microsoft.NET", "Framework64", "v4.0.30319");
  const args = [
    "/nologo",
    `/out:${exePath}`,
    `/r:${join(root, "Microsoft.NET", "assembly", "GAC_MSIL", "System.Runtime", "v4.0_4.0.0.0__b03f5f7f11d50a3a", "System.Runtime.dll")}`,
    `/r:${join(root, "Microsoft.NET", "assembly", "GAC_MSIL", "System.Runtime.InteropServices.WindowsRuntime", "v4.0_4.0.0.0__b03f5f7f11d50a3a", "System.Runtime.InteropServices.WindowsRuntime.dll")}`,
    `/r:${join(framework, "mscorlib.dll")}`,
    `/r:${join(framework, "System.dll")}`,
  ];
  for (const meta of readdirSync(join(root, "System32", "WinMetadata"))) {
    if (meta.endsWith(".winmd")) {
      args.push(`/r:${join(root, "System32", "WinMetadata", meta)}`);
    }
  }
  args.push(csPath);

  await new Promise<void>((resolve, reject) => {
    const proc = spawn(cscPath(), args, { windowsHide: true });
    proc.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error("Could not compile the Windows MIDI listener."));
    });
  });
  return exePath;
}

export function subscribeMidi(listener: Listener): () => void {
  listeners.add(listener);
  if (lastReady) listener(lastReady);
  return () => listeners.delete(listener);
}

export async function openBluetoothMidi(): Promise<MidiLiveEvent> {
  if (process.platform !== "win32") {
    return {
      kind: "fail",
      error: "Bluetooth MIDI on this path exists on Windows.",
    };
  }
  if (opening) return opening;
  opening = openBluetoothListener();
  try {
    return await opening;
  } finally {
    opening = null;
  }
}

async function openBluetoothListener(): Promise<MidiLiveEvent> {
  if (child && lastReady) return lastReady;
  if (child) return waitForReady();

  try {
    await stopStaleListeners();
    const exe = await compileListener();
    const spawned = spawn(exe, [], { windowsHide: true });
    child = spawned;
    if (spawned.pid) writeFileSync(listenerPidPath(), String(spawned.pid));
    spawned.stdout?.setEncoding("utf8");
    let buffer = "";
    spawned.stdout?.on("data", (chunk: string) => {
      buffer += chunk;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) handleLine(line.trim());
    });
    spawned.on("exit", () => {
      if (child !== spawned) return;
      child = null;
      lastReady = null;
      try {
        const recorded = Number(readFileSync(listenerPidPath(), "utf8"));
        if (recorded === spawned.pid) unlinkSync(listenerPidPath());
      } catch {
        // The pid file can already belong to a replacement listener.
      }
      emit({ kind: "fail", error: "The Bluetooth piano listener stopped." });
    });
    return await waitForReady();
  } catch (error) {
    return {
      kind: "fail",
      error:
        error instanceof Error ? error.message : "Could not open Bluetooth MIDI.",
    };
  }
}

function handleLine(line: string): void {
  if (!line) return;
  if (line.startsWith("ready ")) {
    emit({ kind: "ready", name: line.slice(6) });
    return;
  }
  if (line.startsWith("fail ")) {
    emit({ kind: "fail", error: midiFailMessage(line) });
    return;
  }
  const [kind, note] = line.split(" ");
  const midi = Number(note);
  if ((kind === "on" || kind === "off") && Number.isFinite(midi)) {
    emit({ kind: "note", midi, on: kind === "on" });
  }
}

function midiFailMessage(line: string): string {
  if (line === "fail none") {
    return "MIDI Piano was not found. Turn the piano on and check Bluetooth pairing.";
  }
  if (line === "fail open") {
    return "Could not open the Bluetooth piano.";
  }
  return line;
}

function waitForReady(): Promise<MidiLiveEvent> {
  if (lastReady) return Promise.resolve(lastReady);
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      listeners.delete(onEvent);
      child?.kill();
      resolve({
        kind: "fail",
        error:
          "MIDI Piano was not found. Turn the piano on and check Bluetooth pairing.",
      });
    }, 8000);
    function onEvent(event: MidiLiveEvent) {
      if (event.kind === "ready" || event.kind === "fail") {
        clearTimeout(timer);
        listeners.delete(onEvent);
        resolve(event);
      }
    }
    listeners.add(onEvent);
  });
}
