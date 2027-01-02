import { execFile, spawn, type ChildProcess } from "node:child_process";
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
import type { MidiLiveEvent } from "@/lib/midi";

export type { MidiLiveEvent };

type Listener = (event: MidiLiveEvent) => void;

const listeners = new Set<Listener>();
const waiters = new Set<Listener>();
const RECONNECT_MS = 1500;
const RECONNECT_MAX_MS = 8000;
let child: ChildProcess | null = null;
let lastReady: MidiLiveEvent | null = null;
let opening: Promise<MidiLiveEvent> | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectDelay = RECONNECT_MS;
let pendingFail = "";

function listenerDir(): string {
  return join(tmpdir(), "piano-tutor-midi");
}

function listenerExePath(): string {
  return join(listenerDir(), "listen.exe");
}

function listenerPidPath(): string {
  return join(listenerDir(), "listen.pid");
}

function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function waitForPidExit(pid: number): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < 2000 && processAlive(pid)) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

async function stopRecordedListener(): Promise<boolean> {
  if (!existsSync(listenerPidPath())) return false;
  const pid = Number(readFileSync(listenerPidPath(), "utf8"));
  try {
    unlinkSync(listenerPidPath());
  } catch {
    // The pid file can disappear with the process.
  }
  if (!Number.isInteger(pid) || pid <= 0 || !processAlive(pid)) return true;
  try {
    process.kill(pid);
  } catch {
    return true;
  }
  await waitForPidExit(pid);
  return !processAlive(pid);
}

function stopUntrackedListener(): Promise<void> {
  const exe = listenerExePath().replace(/'/g, "''");
  return new Promise((resolve, reject) => {
    execFile(
      "powershell.exe",
      [
        "-NoProfile",
        "-Command",
        [
          `$exe = '${exe}'`,
          "Get-Process -Name listen -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe } | Stop-Process -Force",
          "$deadline = (Get-Date).AddSeconds(2)",
          "while ((Get-Date) -lt $deadline) {",
          "  $left = @(Get-Process -Name listen -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe })",
          "  if ($left.Count -eq 0) { exit 0 }",
          "  Start-Sleep -Milliseconds 50",
          "}",
          "exit 1",
        ].join("; "),
      ],
      { windowsHide: true },
      (error) => {
        if (error) reject(error);
        else resolve();
      },
    );
  });
}

async function stopLeftoverListener(): Promise<void> {
  if (await stopRecordedListener()) return;
  await stopUntrackedListener();
}

function emit(event: MidiLiveEvent): void {
  if (event.kind === "ready") lastReady = event;
  if (event.kind === "fail") lastReady = null;
  for (const listener of [...listeners, ...waiters]) {
    try {
      listener(event);
    } catch {
      listeners.delete(listener);
      waiters.delete(listener);
    }
  }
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

function clearReconnect(): void {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function scheduleReconnect(): void {
  if (listeners.size === 0 || reconnectTimer) return;
  const delay = reconnectDelay;
  reconnectDelay = Math.min(delay * 2, RECONNECT_MAX_MS);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    void ensureBluetoothMidi();
  }, delay);
}

function releaseListener(
  spawned: ChildProcess | null,
  error?: string,
): void {
  if (spawned && child !== spawned) return;
  const message =
    error || pendingFail || "The Bluetooth piano listener stopped.";
  pendingFail = "";
  if (child) {
    child.kill();
    child = null;
  }
  try {
    unlinkSync(listenerPidPath());
  } catch {
    // The pid file can already be gone.
  }
  lastReady = null;
  emit({ kind: "fail", error: message });
  scheduleReconnect();
}

export function subscribeMidi(listener: Listener): () => void {
  listeners.add(listener);
  if (lastReady) listener(lastReady);
  void ensureBluetoothMidi();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) clearReconnect();
  };
}

function failOpen(error: string): MidiLiveEvent {
  const event = { kind: "fail" as const, error };
  emit(event);
  scheduleReconnect();
  return event;
}

async function ensureBluetoothMidi(): Promise<MidiLiveEvent> {
  if (process.platform !== "win32") {
    return failOpen("Bluetooth MIDI on this path exists on Windows.");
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
  if (child) return waitForReady(child);

  try {
    await stopLeftoverListener();
    const exe = await compileListener();
    const spawned = spawn(exe, [], {
      windowsHide: true,
      stdio: ["pipe", "pipe", "ignore"],
    });
    child = spawned;
    if (spawned.pid) writeFileSync(listenerPidPath(), String(spawned.pid));
    spawned.stdout?.setEncoding("utf8");
    let buffer = "";
    spawned.stdout?.on("data", (chunk: string) => {
      if (child !== spawned) return;
      buffer += chunk;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) handleLine(line.trim());
    });
    spawned.on("error", () => {
      releaseListener(spawned, "Could not open the Bluetooth piano.");
    });
    spawned.on("exit", () => {
      releaseListener(spawned);
    });
    const result = await waitForReady(spawned);
    if (result.kind === "ready") {
      reconnectDelay = RECONNECT_MS;
      clearReconnect();
    } else {
      scheduleReconnect();
    }
    return result;
  } catch (error) {
    return failOpen(
      error instanceof Error ? error.message : "Could not open Bluetooth MIDI.",
    );
  }
}

function handleLine(line: string): void {
  if (!line) return;
  if (line.startsWith("ready ")) {
    emit({ kind: "ready", name: line.slice(6) });
    return;
  }
  if (line.startsWith("fail ")) {
    pendingFail = midiFailMessage(line);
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

function waitForReady(spawned: ChildProcess): Promise<MidiLiveEvent> {
  if (lastReady) return Promise.resolve(lastReady);
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      waiters.delete(onEvent);
      const error =
        "MIDI Piano was not found. Turn the piano on and check Bluetooth pairing.";
      releaseListener(spawned, error);
      resolve({ kind: "fail", error });
    }, 8000);
    function onEvent(event: MidiLiveEvent) {
      if (event.kind === "ready" || event.kind === "fail") {
        clearTimeout(timer);
        waiters.delete(onEvent);
        resolve(event);
      }
    }
    waiters.add(onEvent);
  });
}
