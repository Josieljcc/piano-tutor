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
  type MidiLiveEvent,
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
  const bleLinkRef = useRef<{ state: "down" | "connecting" | "live"; name: string }>({
    state: "down",
    name: "",
  });
  const bleErrorRef = useRef("");
  const usbDeniedRef = useRef(false);
  const inputsRef = useRef<{ id: string; name: string }[]>([]);
  const heldUsb = useRef(new Set<number>());
  const heldBle = useRef(new Set<number>());
  const reopenTimer = useRef<number | null>(null);

  const subscribe = useCallback((fn: Listener) => {
    listeners.current.add(fn);
    return () => listeners.current.delete(fn);
  }, []);

  function emit(midi: number, on: boolean) {
    listeners.current.forEach((fn) => fn(midi, on));
  }

  function emitUsb(midi: number, on: boolean) {
    if (on) heldUsb.current.add(midi);
    else heldUsb.current.delete(midi);
    emit(midi, on);
  }

  function emitBle(midi: number, on: boolean) {
    if (on) heldBle.current.add(midi);
    else heldBle.current.delete(midi);
    emit(midi, on);
  }

  function bluetoothListed() {
    return bleLinkRef.current.state !== "down" && Boolean(bleLinkRef.current.name);
  }

  function applyError() {
    const usbSelected =
      Boolean(selectedRef.current) &&
      selectedRef.current !== "ble" &&
      inputsRef.current.some((input) => input.id === selectedRef.current);
    if (bleErrorRef.current && !usbSelected) {
      setError(bleErrorRef.current);
      return;
    }
    if (usbDeniedRef.current && !bluetoothListed()) {
      setError("Web MIDI permission was denied.");
      return;
    }
    setError("");
  }

  function applyStatus() {
    const selected = selectedRef.current;
    const usbReady =
      Boolean(selected) &&
      selected !== "ble" &&
      inputsRef.current.some((input) => input.id === selected);
    const bleReady = selected === "ble" && bleLinkRef.current.state === "live";
    if (usbReady || bleReady) {
      setStatus("ready");
      return;
    }
    if (!wantedRef.current) {
      setStatus("idle");
      return;
    }
    setStatus(sourceRef.current ? "reconnecting" : "opening");
  }

  function listInputs(): { id: string; name: string }[] {
    const nextInputs: { id: string; name: string }[] = [];
    accessRef.current?.inputs.forEach((input) => {
      nextInputs.push({ id: input.id, name: input.name ?? input.id });
    });
    if (bluetoothListed()) {
      nextInputs.push({ id: "ble", name: bleLinkRef.current.name });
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
      if (command === 0x90 && velocity > 0) emitUsb(midi, true);
      if (command === 0x80 || (command === 0x90 && velocity === 0)) {
        emitUsb(midi, false);
      }
    };
  }

  function refreshInputs() {
    const nextInputs = listInputs();
    inputsRef.current = nextInputs;
    setInputs(nextInputs);
    const remembered = readMidiMemory().inputId;
    const next =
      selectedRef.current &&
      nextInputs.some((input) => input.id === selectedRef.current) &&
      remembered === selectedRef.current
        ? selectedRef.current
        : preferredMidiInput(nextInputs, remembered);
    if (next !== selectedRef.current) {
      releaseUsbKeys();
      releaseBluetoothKeys();
    }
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
      usbDeniedRef.current = false;
      refreshInputs();
      applyError();
    } catch {
      usbDeniedRef.current = true;
      applyError();
    }
  }

  function clearReopen() {
    if (reopenTimer.current != null) {
      window.clearTimeout(reopenTimer.current);
      reopenTimer.current = null;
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

  function releaseUsbKeys() {
    for (const midi of [...heldUsb.current]) emit(midi, false);
    heldUsb.current.clear();
  }

  function releaseBluetoothKeys() {
    for (const midi of [...heldBle.current]) emit(midi, false);
    heldBle.current.clear();
  }

  function persistConnection() {
    writeMidiMemory({
      inputId: readMidiMemory().inputId,
      connected: true,
    });
  }

  function handleLive(event: MessageEvent<string>) {
    const data = JSON.parse(event.data) as MidiLiveEvent;
    if (data.kind === "ready" && data.name) {
      bleLinkRef.current = { state: "live", name: data.name };
      bleErrorRef.current = "";
      refreshInputs();
      persistConnection();
      applyError();
      return;
    }
    if (data.kind === "fail") {
      bleLinkRef.current = { state: "down", name: "" };
      bleErrorRef.current = data.error ?? "";
      releaseBluetoothKeys();
      refreshInputs();
      applyError();
      return;
    }
    if (
      data.kind === "note" &&
      data.midi != null &&
      selectedRef.current === "ble"
    ) {
      emitBle(data.midi, Boolean(data.on));
    }
  }

  function openSource() {
    if (sourceRef.current && sourceRef.current.readyState !== EventSource.CLOSED) {
      return;
    }
    closeSource();
    const source = new EventSource("/api/midi/live");
    sourceRef.current = source;
    source.onmessage = handleLive;
    source.onerror = () => {
      if (!wantedRef.current || sourceRef.current !== source) return;
      releaseBluetoothKeys();
      if (source.readyState === EventSource.CLOSED) {
        bleLinkRef.current = { state: "down", name: "" };
        refreshInputs();
        closeSource();
        clearReopen();
        reopenTimer.current = window.setTimeout(() => {
          reopenTimer.current = null;
          if (wantedRef.current) openSource();
        }, 1500);
      } else if (bleLinkRef.current.name) {
        bleLinkRef.current = {
          state: "connecting",
          name: bleLinkRef.current.name,
        };
      }
      applyStatus();
    };
    applyStatus();
  }

  async function connect() {
    wantedRef.current = true;
    clearReopen();
    bleErrorRef.current = "";
    usbDeniedRef.current = false;
    applyError();
    applyStatus();
    openSource();
    persistConnection();
    void openAccess();
  }

  function select(id: string) {
    if (id !== selectedRef.current) {
      releaseUsbKeys();
      releaseBluetoothKeys();
    }
    selectedRef.current = id;
    setSelectedId(id);
    writeMidiMemory({ inputId: id, connected: true });
    bindSelected(id);
    applyStatus();
    applyError();
  }

  useEffect(() => {
    if (readMidiMemory().connected) void connect();
    return () => {
      wantedRef.current = false;
      clearReopen();
      closeSource();
      releaseUsbKeys();
      releaseBluetoothKeys();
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
