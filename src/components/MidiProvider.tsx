"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  preferredMidiInput,
  readMidiMemory,
  writeMidiMemory,
  type MidiStatus,
} from "@/lib/midi";

type Listener = (midi: number, on: boolean) => void;

type MidiSession = {
  status: MidiStatus;
  error: string;
  inputs: { id: string; name: string }[];
  selectedId: string;
  connect: () => Promise<void>;
  select: (id: string) => void;
  subscribe: (fn: Listener) => () => void;
};

type MidiDisplay = {
  lastMidi: number | null;
};

const MidiContext = createContext<MidiSession | null>(null);
const MidiDisplayContext = createContext<MidiDisplay | null>(null);
const RECONNECT_MS = 1500;
const RECONNECT_MAX_MS = 8000;

export function MidiProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<MidiStatus>("idle");
  const [error, setError] = useState("");
  const [inputs, setInputs] = useState<{ id: string; name: string }[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [lastMidi, setLastMidi] = useState<number | null>(null);
  const listeners = useRef(new Set<Listener>());
  const sourceRef = useRef<EventSource | null>(null);
  const accessRef = useRef<MIDIAccess | null>(null);
  const selectedRef = useRef("");
  const reconnectTimer = useRef<number | null>(null);
  const reconnectDelay = useRef(RECONNECT_MS);
  const wantedRef = useRef(false);
  const openingRef = useRef(false);
  const bleNameRef = useRef("");
  const inputsRef = useRef<{ id: string; name: string }[]>([]);

  const subscribe = useCallback((fn: Listener) => {
    listeners.current.add(fn);
    return () => listeners.current.delete(fn);
  }, []);

  function emit(midi: number, on: boolean) {
    if (on) setLastMidi(midi);
    listeners.current.forEach((fn) => fn(midi, on));
  }

  function clearReconnect() {
    if (reconnectTimer.current != null) {
      window.clearTimeout(reconnectTimer.current);
      reconnectTimer.current = null;
    }
  }

  function applyStatus() {
    if (!wantedRef.current) {
      setStatus(inputsRef.current.length > 0 ? "ready" : "idle");
      return;
    }
    if (openingRef.current) {
      setStatus(inputsRef.current.length > 0 ? "ready" : "opening");
      return;
    }
    if (reconnectTimer.current != null) {
      setStatus(inputsRef.current.length > 0 ? "ready" : "reconnecting");
      return;
    }
    setStatus(inputsRef.current.length > 0 ? "ready" : "empty");
  }

  function scheduleReconnect() {
    if (!wantedRef.current) return;
    clearReconnect();
    const delay = reconnectDelay.current;
    reconnectDelay.current = Math.min(delay * 2, RECONNECT_MAX_MS);
    reconnectTimer.current = window.setTimeout(() => {
      reconnectTimer.current = null;
      void openBluetooth();
    }, delay);
    applyStatus();
  }

  function listInputs(): { id: string; name: string }[] {
    const nextInputs: { id: string; name: string }[] = [];
    accessRef.current?.inputs.forEach((input) => {
      nextInputs.push({ id: input.id, name: input.name ?? input.id });
    });
    if (bleNameRef.current) {
      nextInputs.push({ id: "ble", name: bleNameRef.current });
    }
    return nextInputs;
  }

  function refreshInputs() {
    const nextInputs = listInputs();
    inputsRef.current = nextInputs;
    setInputs(nextInputs);
    const memory = readMidiMemory();
    const first = preferredMidiInput(
      nextInputs,
      memory.inputId || selectedRef.current,
    );
    selectedRef.current = first;
    setSelectedId(first);
    if (memory.inputId && nextInputs.some((input) => input.id === memory.inputId)) {
      writeMidiMemory({ inputId: memory.inputId, connected: true });
    } else if (!memory.inputId && first) {
      writeMidiMemory({ inputId: first, connected: true });
    } else if (memory.connected) {
      writeMidiMemory({ inputId: memory.inputId, connected: true });
    }
    applyStatus();
  }

  function bindAccess(access: MIDIAccess) {
    accessRef.current = access;
    access.onstatechange = () => {
      if (wantedRef.current) refreshInputs();
    };
  }

  async function openAccess() {
    if (!navigator.requestMIDIAccess) return;
    try {
      const access = await navigator.requestMIDIAccess();
      if (!wantedRef.current) return;
      bindAccess(access);
    } catch {
      setError("Web MIDI permission was denied.");
    }
  }

  function dropBluetooth(source?: EventSource) {
    source?.close();
    if (!source || sourceRef.current === source) sourceRef.current = null;
    bleNameRef.current = "";
    refreshInputs();
    scheduleReconnect();
  }

  async function openBluetooth() {
    if (!wantedRef.current || openingRef.current) return;
    openingRef.current = true;
    applyStatus();
    try {
      const response = await fetch("/api/midi/open", { method: "POST" });
      const body = (await response.json()) as { name?: string; error?: string };
      if (!wantedRef.current) return;
      if (response.ok && body.name) {
        bleNameRef.current = body.name;
        sourceRef.current?.close();
        const source = new EventSource("/api/midi/live");
        source.onmessage = (event) => {
          const data = JSON.parse(event.data) as {
            kind: string;
            midi?: number;
            on?: boolean;
            error?: string;
          };
          if (data.kind === "fail") {
            if (data.error) setError(data.error);
            dropBluetooth(source);
            return;
          }
          if (
            data.kind === "note" &&
            data.midi != null &&
            selectedRef.current === "ble"
          ) {
            emit(data.midi, Boolean(data.on));
          }
        };
        source.onerror = () => {
          dropBluetooth(source);
        };
        sourceRef.current = source;
        setError("");
        reconnectDelay.current = RECONNECT_MS;
        clearReconnect();
        refreshInputs();
        return;
      }
      bleNameRef.current = "";
      if (body.error) setError(body.error);
      refreshInputs();
      scheduleReconnect();
    } catch {
      if (!wantedRef.current) return;
      bleNameRef.current = "";
      setError("Could not open the Bluetooth piano.");
      refreshInputs();
      scheduleReconnect();
    } finally {
      openingRef.current = false;
      applyStatus();
    }
  }

  async function connect() {
    wantedRef.current = true;
    clearReconnect();
    reconnectDelay.current = RECONNECT_MS;
    setError("");
    await openAccess();
    await openBluetooth();
  }

  function select(id: string) {
    selectedRef.current = id;
    setSelectedId(id);
    writeMidiMemory({ inputId: id, connected: true });
    const input = accessRef.current?.inputs.get(id);
    accessRef.current?.inputs.forEach((item) => {
      item.onmidimessage = null;
    });
    if (input) {
      input.onmidimessage = (event) => {
        const [statusByte, midi, velocity] = event.data ?? [];
        const command = statusByte & 0xf0;
        if (command === 0x90 && velocity > 0) emit(midi, true);
        if (command === 0x80 || (command === 0x90 && velocity === 0)) {
          emit(midi, false);
        }
      };
    }
  }

  useEffect(() => {
    if (selectedId && selectedId !== "ble") select(selectedId);
  }, [selectedId]);

  useEffect(() => {
    if (readMidiMemory().connected) void connect();
    return () => {
      wantedRef.current = false;
      sourceRef.current?.close();
      clearReconnect();
    };
  }, []);

  const session = useMemo<MidiSession>(
    () => ({
      status,
      error,
      inputs,
      selectedId,
      connect,
      select,
      subscribe,
    }),
    [status, error, inputs, selectedId, subscribe],
  );
  const display = useMemo<MidiDisplay>(() => ({ lastMidi }), [lastMidi]);

  return (
    <MidiContext.Provider value={session}>
      <MidiDisplayContext.Provider value={display}>
        {children}
      </MidiDisplayContext.Provider>
    </MidiContext.Provider>
  );
}

export function useMidi(): MidiSession {
  const value = useContext(MidiContext);
  if (!value) throw new Error("MidiProvider missing");
  return value;
}

export function useMidiDisplay(): MidiDisplay {
  const value = useContext(MidiDisplayContext);
  if (!value) throw new Error("MidiProvider missing");
  return value;
}
