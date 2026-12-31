export function holdNote(held: number[], midi: number): number[] {
  return held.includes(midi) ? held : [...held, midi];
}

export function releaseNote(held: number[], midi: number): number[] {
  return held.filter((note) => note !== midi);
}
