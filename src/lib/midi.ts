export const MIDI_MEMORY_KEY = "piano-tutor-midi";

export type MidiMemory = {
  inputId: string;
  connected: boolean;
};

export type MidiStatus =
  | "idle"
  | "opening"
  | "reconnecting"
  | "ready"
  | "empty";

export function preferredMidiInput(
  inputs: { id: string; name: string }[],
  rememberedId: string,
): string {
  if (rememberedId && inputs.some((input) => input.id === rememberedId)) {
    return rememberedId;
  }
  const bluetooth =
    inputs.find((input) => input.id === "ble") ??
    inputs.find((input) =>
      input.name.includes("MIDI Piano (Bluetooth MIDI IN)"),
    );
  return bluetooth?.id ?? inputs[0]?.id ?? "";
}

export function nextMidiSelection(
  inputs: { id: string; name: string }[],
  rememberedId: string,
  currentId: string,
): string {
  if (currentId && inputs.some((input) => input.id === currentId)) {
    return currentId;
  }
  return preferredMidiInput(inputs, rememberedId);
}

export function rememberedMidiWrite(
  rememberedId: string,
  selectedId: string,
): MidiMemory {
  return {
    inputId: rememberedId || (selectedId === "ble" ? "ble" : ""),
    connected: true,
  };
}

export function parseMidiMemory(raw: string | null): MidiMemory {
  if (!raw) return { inputId: "", connected: false };
  try {
    const value = JSON.parse(raw) as Partial<MidiMemory>;
    return {
      inputId: typeof value.inputId === "string" ? value.inputId : "",
      connected: value.connected === true,
    };
  } catch {
    return { inputId: "", connected: false };
  }
}

export function serializeMidiMemory(memory: MidiMemory): string {
  return JSON.stringify(memory);
}

export function readMidiMemory(): MidiMemory {
  if (typeof window === "undefined") {
    return { inputId: "", connected: false };
  }
  return parseMidiMemory(window.localStorage.getItem(MIDI_MEMORY_KEY));
}

export function writeMidiMemory(memory: MidiMemory): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(MIDI_MEMORY_KEY, serializeMidiMemory(memory));
}
