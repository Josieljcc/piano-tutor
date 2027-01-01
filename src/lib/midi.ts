import { noteName } from "./notes";

export const MIDI_INPUT_KEY = "piano-tutor-midi-input";
export const MIDI_CONNECTED_KEY = "piano-tutor-midi-connected";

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

export function lastNoteLabel(midi: number | null): string {
  if (midi == null) return "";
  return noteName(midi);
}

export function readMidiMemory(): {
  inputId: string;
  connected: boolean;
} {
  if (typeof window === "undefined") {
    return { inputId: "", connected: false };
  }
  return {
    inputId: window.localStorage.getItem(MIDI_INPUT_KEY) ?? "",
    connected: window.localStorage.getItem(MIDI_CONNECTED_KEY) === "1",
  };
}

export function writeMidiMemory(inputId: string, connected: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(MIDI_INPUT_KEY, inputId);
  window.localStorage.setItem(MIDI_CONNECTED_KEY, connected ? "1" : "0");
}
