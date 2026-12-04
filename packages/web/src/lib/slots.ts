// huecos de jugador de un partido: 0 y 1 son el equipo 1, 2 y 3 el equipo 2; en individual se usan 0 y 2
import { PLAYERS_PER_SIDE, type Format } from '@pickleball/contracts';

export type Slots = (number | null)[];
export const EMPTY_SLOTS: Slots = [null, null, null, null];

/** los huecos de cada equipo en esa modalidad. */
export const teamSlots = (format: Format): number[][] => (PLAYERS_PER_SIDE[format] === 2 ? [[0, 1], [2, 3]] : [[0], [2]]);

/** los jugadores elegidos de cada lado (sin huecos vacíos). */
export const sidesOf = (format: Format, slots: Slots): [number[], number[]] => {
  const [one, two] = teamSlots(format).map((keys) => keys.map((k) => slots[k]).filter((id): id is number => id !== null));
  return [one!, two!];
};

/** huecos a partir de los dos lados. */
export const slotsOf = (side1: number[], side2: number[]): Slots => [
  side1[0] ?? null,
  side1[1] ?? null,
  side2[0] ?? null,
  side2[1] ?? null,
];
