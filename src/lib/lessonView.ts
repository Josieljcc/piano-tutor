import type { Status } from "../server/judge/rules";

type Flash = {
  midi: number;
  played: number | null;
  status: Status;
};

export function lessonView(input: {
  current: number | undefined;
  flash: Flash | null;
  listenMidi: number | null;
  showGuide: boolean;
  lastMidi?: number;
  repairing?: boolean;
}): {
  midi: number;
  highlight: boolean;
  status: Status | null;
  guide: number | null;
  judged: { midi: number; status: Status }[];
  showName: boolean;
} {
  if (input.flash) {
    return {
      midi: input.flash.midi,
      highlight: input.listenMidi === input.flash.midi,
      status: input.flash.status,
      guide: input.repairing || input.showGuide ? input.flash.midi : null,
      judged:
        input.flash.played == null
          ? []
          : [{ midi: input.flash.played, status: input.flash.status }],
      showName: true,
    };
  }
  if (input.current != null) {
    return {
      midi: input.current,
      highlight: true,
      status: null,
      guide: input.repairing || input.showGuide ? input.current : null,
      judged: [],
      showName: true,
    };
  }
  return {
    midi: input.lastMidi ?? 60,
    highlight: false,
    status: null,
    guide: null,
    judged: [],
    showName: false,
  };
}
