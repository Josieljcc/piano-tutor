export function holdNote(held: number[], midi: number): number[] {
  return held.includes(midi) ? held : [...held, midi];
}

export function releaseNote(held: number[], midi: number): number[] {
  return held.filter((note) => note !== midi);
}

export function holdListen(held: number[], midi: number): number[] {
  return [...held, midi];
}

export function releaseListen(held: number[], midi: number): number[] {
  const index = held.indexOf(midi);
  if (index < 0) return held;
  return [...held.slice(0, index), ...held.slice(index + 1)];
}

export function unionHeld(...groups: number[][]): number[] {
  const held: number[] = [];
  for (const group of groups) {
    for (const midi of group) {
      if (!held.includes(midi)) held.push(midi);
    }
  }
  return held;
}
