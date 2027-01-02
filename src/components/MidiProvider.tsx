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
  nextMidiSelection,
  readMidiMemory,
  rememberedMidiWrite,
  writeMidiMemory,
  type MidiStatus,
} from "@/lib/midi";

type Listener = (midi: number, on: boolean) => void;

type MidiState = {
  status: MidiStatus;
  error: string;
  inputs: { id: string; name: string }[];
  selectedId: string;
  connect: () => Promise<void>;
  select: (id: string) => void;
  subscribe: (fn: Listener) => () => void;
};

const MidiContext = createContext<MidiState | null>(null);

export function MidiProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<MidiStatus>("idle");
  const [error, setError] = useState("");
  const [inputs, setInputs] = useState<{ id: string; name: string }[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const listeners = useRef(new Set<Listener>());
  const sourceRef = useRef<EventSource | null>(null);
  const accessRef = useRef<MIDIAccess | null>(null);
  const selectedRef = useRef("");
  const wantedRef = useRef(false);
  const openingRef = useRef(false);
  const bleNameRef = useRef("");
  const inputsRef = useRef<{ id: string; name: string }[]>([]);

  const subscribe = useCallback((fn: Listener) => {
    listeners.current.add(fn);
    return () => listeners.current.delete(fn);
  }, []);

  function emit(midi: number, on: boolean) {
    listeners.current.forEach((fn) => fn(midi, on));
  }

  function applyStatus() {
    if (inputsRef.current.length > 0) {
      setStatus("ready");
      return;
    }
    if (!wantedRef.current) {
      setStatus("idle");
      return;
    }
    if (openingRef.current) {
      setStatus("opening");
      return;
    }
    setStatus(sourceRef.current ? "reconnecting" : "empty");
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

  function bindSelected(id: string) {
    accessRef.current?.inputs.forEach((item) => {
      item.onmidimessage = null;
    });
    if (!id || id === "ble") return;
    const input = accessRef.current?.inputs.get(id);
    if (!input) return;
    input.onmidimessage = (event) => {
      const [statusByte, midi, velocity] = event.data ?? [];
      const command = statusByte & 0xf0;
      if (command === 0x90 && velocity > 0) emit(midi, true);
      if (command === 0x80 || (command === 0x90 && velocity === 0)) {
        emit(midi, false);
      }
    };
  }

  function refreshInputs() {
    const nextInputs = listInputs();
    inputsRef.current = nextInputs;
    setInputs(nextInputs);
    const next = nextMidiSelection(
      nextInputs,
      readMidiMemory().inputId,
      selectedRef.current,
    );
    selectedRef.current = next;
    setSelectedId(next);
    bindSelected(next);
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
      refreshInputs();
    } catch {
      setError("Web MIDI permission was denied.");
    }
  }

  function closeSource() {
    const source = sourceRef.current;
    if (!source) return;
    source.onmessage = null;
    source.onerror = null;
    sourceRef.current = null;
    source.close();
  }

  function persistConnection() {
    writeMidiMemory(
      rememberedMidiWrite(readMidiMemory().inputId, selectedRef.current),
    );
  }

  function handleLive(event: MessageEvent<string>) {
    const data = JSON.parse(event.data) as {
      kind: string;
      name?: string;
      midi?: number;
      on?: boolean;
      error?: string;
    };
    if (data.kind === "ready" && data.name) {
      bleNameRef.current = data.name;
      setError("");
      refreshInputs();
      persistConnection();
      return;
    }
    if (data.kind === "fail") {
      if (data.error) setError(data.error);
      bleNameRef.current = "";
      refreshInputs();
      return;
    }
    if (
      data.kind === "note" &&
      data.midi != null &&
      selectedRef.current === "ble"
    ) {
      emit(data.midi, Boolean(data.on));
    }
  }

  function openSource() {
    if (sourceRef.current) return;
    const source = new EventSource("/api/midi/live");
    sourceRef.current = source;
    source.onmessage = handleLive;
    source.onerror = () => {
      if (!wantedRef.current || sourceRef.current !== source) return;
      applyStatus();
    };
  }

  async function openBluetooth() {
    if (!wantedRef.current) return;
    openingRef.current = true;
    applyStatus();
    try {
      const response = await fetch("/api/midi/open", { method: "POST" });
      const body = (await response.json()) as { name?: string; error?: string };
      if (!wantedRef.current) return;
      if (response.ok && body.name) {
        bleNameRef.current = body.name;
        setError("");
        openSource();
        refreshInputs();
        persistConnection();
        return;
      }
      if (body.error) setError(body.error);
      bleNameRef.current = "";
      openSource();
      refreshInputs();
    } catch {
      if (!wantedRef.current) return;
      setError("Could not open the Bluetooth piano.");
      openSource();
    } finally {
      openingRef.current = false;
      applyStatus();
    }
  }

  async function connect() {
    wantedRef.current = true;
    setError("");
    await openAccess();
    await openBluetooth();
    persistConnection();
  }

  function select(id: string) {
    selectedRef.current = id;
    setSelectedId(id);
    writeMidiMemory({ inputId: id, connected: true });
    bindSelected(id);
  }

  useEffect(() => {
    if (readMidiMemory().connected) void connect();
    return () => {
      wantedRef.current = false;
      closeSource();
    };
  }, []);

  const value = useMemo<MidiState>(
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

  return <MidiContext.Provider value={value}>{children}</MidiContext.Provider>;
}

export function useMidi(): MidiState {
  const value = useContext(MidiContext);
  if (!value) throw new Error("MidiProvider missing");
  return value;
}
