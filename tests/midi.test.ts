import { describe, expect, it } from "vitest";
import {
  nextMidiSelection,
  parseMidiMemory,
  preferredMidiInput,
  rememberedMidiWrite,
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

  it("keeps the live MIDI selection while that input is still listed", () => {
    expect(nextMidiSelection(inputs, "ble", "usb-1")).toBe("usb-1");
    expect(nextMidiSelection(inputs, "usb-1", "missing")).toBe("usb-1");
    expect(nextMidiSelection(inputs, "", "")).toBe("ble");
  });

  it("remembers Bluetooth after connect and keeps an explicit USB choice", () => {
    expect(rememberedMidiWrite("", "ble")).toEqual({
      inputId: "ble",
      connected: true,
    });
    expect(rememberedMidiWrite("", "usb-1")).toEqual({
      inputId: "",
      connected: true,
    });
    expect(rememberedMidiWrite("usb-1", "ble")).toEqual({
      inputId: "usb-1",
      connected: true,
    });
  });

  it("round-trips the remembered MIDI input as one record", () => {
    expect(parseMidiMemory(null)).toEqual({ inputId: "", connected: false });
    expect(parseMidiMemory("{")).toEqual({ inputId: "", connected: false });
    const raw = serializeMidiMemory({ inputId: "ble", connected: true });
    expect(parseMidiMemory(raw)).toEqual({ inputId: "ble", connected: true });
  });
});
