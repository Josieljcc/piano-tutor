import { describe, expect, it } from "vitest";
import {
  lastNoteLabel,
  preferredMidiInput,
} from "../src/lib/midi";

const inputs = [
  { id: "usb-1", name: "USB Piano" },
  { id: "ble", name: "MIDI Piano (Bluetooth MIDI IN)" },
];

describe("MIDI reconnect", () => {
  it("prefers the remembered input, then the Bluetooth piano", () => {
    expect(preferredMidiInput(inputs, "usb-1")).toBe("usb-1");
    expect(preferredMidiInput(inputs, "missing")).toBe("ble");
    expect(preferredMidiInput(inputs, "")).toBe("ble");
    expect(preferredMidiInput([{ id: "usb-1", name: "USB Piano" }], "")).toBe(
      "usb-1",
    );
    expect(preferredMidiInput([], "ble")).toBe("");
  });

  it("names the last played key with scientific pitch", () => {
    expect(lastNoteLabel(60)).toBe("Middle C");
    expect(lastNoteLabel(64)).toBe("E4");
    expect(lastNoteLabel(null)).toBe("");
  });
});
