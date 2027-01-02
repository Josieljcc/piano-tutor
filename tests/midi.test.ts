import { describe, expect, it } from "vitest";
import {
  parseMidiMemory,
  preferredMidiInput,
  serializeMidiMemory,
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
    expect(
      preferredMidiInput([{ id: "usb-1", name: "USB Piano" }], "ble"),
    ).toBe("usb-1");
  });

  it("returns to Bluetooth when it appears and no USB choice was remembered", () => {
    expect(preferredMidiInput([{ id: "usb-1", name: "USB Piano" }], "")).toBe(
      "usb-1",
    );
    expect(preferredMidiInput(inputs, "")).toBe("ble");
    expect(preferredMidiInput(inputs, "ble")).toBe("ble");
  });

  it("round-trips the remembered MIDI input as one record", () => {
    expect(parseMidiMemory(null)).toEqual({ inputId: "", connected: false });
    expect(parseMidiMemory("{")).toEqual({ inputId: "", connected: false });
    const raw = serializeMidiMemory({ inputId: "ble", connected: true });
    expect(parseMidiMemory(raw)).toEqual({ inputId: "ble", connected: true });
  });
});
