"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

type Listener = (midi: number, on: boolean) => void;

type MidiState = {
  status: string;
  error: string;
  inputs: { id: string; name: string }[];
  selectedId: string;
  connect: () => Promise<void>;
  select: (id: string) => void;
  subscribe: (fn: Listener) => () => void;
};

const MidiContext = createContext<MidiState | null>(null);

export function MidiProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [inputs, setInputs] = useState<{ id: string; name: string }[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const listeners = useRef(new Set<Listener>());
  const sourceRef = useRef<EventSource | null>(null);
  const accessRef = useRef<MIDIAccess | null>(null);
  const selectedRef = useRef("");

  function emit(midi: number, on: boolean) {
    listeners.current.forEach((fn) => fn(midi, on));
  }

  async function connect() {
    setStatus("opening");
    setError("");
    const nextInputs: { id: string; name: string }[] = [];
    if (navigator.requestMIDIAccess) {
      try {
        const access = await navigator.requestMIDIAccess();
        accessRef.current = access;
        access.inputs.forEach((input) => {
          nextInputs.push({ id: input.id, name: input.name ?? input.id });
        });
      } catch {
        setError("Web MIDI permission was denied.");
      }
    }
    try {
      const response = await fetch("/api/midi/open", { method: "POST" });
      const body = (await response.json()) as { name?: string; error?: string };
      if (response.ok && body.name) {
        nextInputs.push({ id: "ble", name: body.name });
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
        sourceRef.current = source;
      } else if (body.error) {
        setError(body.error);
      }
    } catch {
      setError("Could not open the Bluetooth piano.");
    }
    setInputs(nextInputs);
    const preferred =
      nextInputs.find((input) => input.id === "ble") ??
      nextInputs.find((input) =>
        (input.name ?? "").includes("MIDI Piano (Bluetooth MIDI IN)"),
      ) ??
      nextInputs[0];
    const first = preferred?.id ?? "";
    selectedRef.current = first;
    setSelectedId(first);
    setStatus(nextInputs.length > 0 ? "ready" : "empty");
  }

  function select(id: string) {
    selectedRef.current = id;
    setSelectedId(id);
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

  const value = useMemo<MidiState>(
    () => ({
      status,
      error,
      inputs,
      selectedId,
      connect,
      select,
      subscribe(fn) {
        listeners.current.add(fn);
        return () => listeners.current.delete(fn);
      },
    }),
    [status, error, inputs, selectedId],
  );

  return <MidiContext.Provider value={value}>{children}</MidiContext.Provider>;
}

export function useMidi(): MidiState {
  const value = useContext(MidiContext);
  if (!value) throw new Error("MidiProvider missing");
  return value;
}
