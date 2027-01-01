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

type MidiState = {
  status: MidiStatus;
  error: string;
  inputs: { id: string; name: string }[];
  selectedId: string;
  lastMidi: number | null;
  connect: () => Promise<void>;
  select: (id: string) => void;
  subscribe: (fn: Listener) => () => void;
};

const MidiContext = createContext<MidiState | null>(null);
const RECONNECT_MS = 1500;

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
  const wantedRef = useRef(false);
  const openingRef = useRef(false);
  const bleNameRef = useRef("");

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

  function scheduleReconnect() {
    if (!wantedRef.current) return;
    setStatus("reconnecting");
    clearReconnect();
    reconnectTimer.current = window.setTimeout(() => {
      void openBluetooth();
    }, RECONNECT_MS);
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
    setInputs(nextInputs);
    const remembered = readMidiMemory().inputId;
    const first = preferredMidiInput(nextInputs, remembered || selectedRef.current);
    selectedRef.current = first;
    setSelectedId(first);
    if (nextInputs.length > 0) {
      writeMidiMemory({ inputId: first, connected: true });
      setStatus("ready");
    } else if (wantedRef.current) {
      setStatus("reconnecting");
    } else {
      setStatus("empty");
    }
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
      bindAccess(access);
    } catch {
      setError("Web MIDI permission was denied.");
    }
  }

  async function openBluetooth() {
    if (!wantedRef.current) return;
    if (openingRef.current) {
      scheduleReconnect();
      return;
    }
    openingRef.current = true;
    try {
      const response = await fetch("/api/midi/open", { method: "POST" });
      const body = (await response.json()) as { name?: string; error?: string };
      if (response.ok && body.name) {
        bleNameRef.current = body.name;
        sourceRef.current?.close();
        const source = new EventSource("/api/midi/live");
        source.onmessage = (event) => {
          const data = JSON.parse(event.data) as {
            kind: string;
            midi?: number;
            on?: boolean;
          };
          if (
            data.kind === "note" &&
            data.midi != null &&
            selectedRef.current === "ble"
          ) {
            emit(data.midi, Boolean(data.on));
          }
        };
        source.onerror = () => {
          source.close();
          if (sourceRef.current === source) sourceRef.current = null;
          bleNameRef.current = "";
          refreshInputs();
          scheduleReconnect();
        };
        sourceRef.current = source;
        setError("");
        refreshInputs();
        return;
      }
      bleNameRef.current = "";
      if (body.error) setError(body.error);
      refreshInputs();
      scheduleReconnect();
    } catch {
      bleNameRef.current = "";
      setError("Could not open the Bluetooth piano.");
      refreshInputs();
      scheduleReconnect();
    } finally {
      openingRef.current = false;
    }
  }

  async function connect() {
    wantedRef.current = true;
    clearReconnect();
    setStatus("opening");
    setError("");
    await openAccess();
    await openBluetooth();
    if (!bleNameRef.current && listInputs().length === 0 && !wantedRef.current) {
      setStatus("empty");
    }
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

  const value = useMemo<MidiState>(
    () => ({
      status,
      error,
      inputs,
      selectedId,
      lastMidi,
      connect,
      select,
      subscribe,
    }),
    [status, error, inputs, selectedId, lastMidi, subscribe],
  );

  return <MidiContext.Provider value={value}>{children}</MidiContext.Provider>;
}

export function useMidi(): MidiState {
  const value = useContext(MidiContext);
  if (!value) throw new Error("MidiProvider missing");
  return value;
}
