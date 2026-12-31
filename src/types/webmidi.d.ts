interface MIDIMessageEvent extends Event {
  data: Uint8Array | null;
}

interface MIDIInput {
  id: string;
  name?: string;
  onmidimessage: ((event: MIDIMessageEvent) => void) | null;
}

interface MIDIAccess {
  inputs: {
    forEach: (fn: (input: MIDIInput) => void) => void;
    get: (id: string) => MIDIInput | undefined;
  };
}

interface Navigator {
  requestMIDIAccess?: () => Promise<MIDIAccess>;
}
