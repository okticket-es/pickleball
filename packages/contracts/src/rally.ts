// marcador en vivo (t#803): un partido punto a punto con saque (side-out): solo puntúa quien saca, y en dobles hay
// dos servidores por lado y se empieza en 0-0-2. las posiciones solo cambian cuando puntúa quien saca: sus dos
// jugadores se cruzan. de ahí salen quién saca y desde dónde, y quién recibe (siempre en diagonal). puro: la web
// guarda el estado y su historial para deshacer
import { FORMAT, TARGET_POINTS, isFinalScore, type Format } from './match.js';

export type Side = 0 | 1;
export type Slot = 0 | 1;

export interface RallyState {
  format: Format;
  score: [number, number];
  serving: Side;
  /** 1 o 2: número de servidor del lado que saca (solo cuenta en dobles). */
  server: 1 | 2;
  /** jugador del lado que saca (0 o 1) que tiene el saque. */
  serverSlot: Slot;
  /** jugador de cada lado que está en la mitad derecha de su campo. */
  right: [Slot, Slot];
}

const other = (s: Side): Side => (s === 0 ? 1 : 0);
const flip = (s: Slot): Slot => (s === 0 ? 1 : 0);
const isDoubles = (s: Pick<RallyState, 'format'>): boolean => s.format === FORMAT.doubles;

/** estado al empezar: en dobles, el primer lado solo tiene un servidor (0-0-2). */
export function initialRally(format: Format, firstServing: Side = 0): RallyState {
  return { format, score: [0, 0], serving: firstServing, server: isDoubles({ format }) ? 2 : 1, serverSlot: 0, right: [0, 0] };
}

/** true si el marcador ya cierra el partido. */
export const isOver = (s: RallyState): boolean => isFinalScore(s.score[0], s.score[1]);

/** lado ganador, o null si el partido sigue. */
export const winnerOf = (s: RallyState): Side | null => (isOver(s) ? (s.score[0] > s.score[1] ? 0 : 1) : null);

/** desde el 6–6 y hasta que alguien saque 2 de ventaja. */
export const isDeuce = (s: RallyState): boolean => Math.min(...s.score) >= TARGET_POINTS - 1 && !isOver(s);

/** el estado tras un rally (un intercambio) que gana `winner`. un partido terminado no cambia. */
export function applyRally(s: RallyState, winner: Side): RallyState {
  if (isOver(s)) return s;
  if (winner === s.serving) {
    const score: [number, number] = [s.score[0], s.score[1]];
    score[winner] += 1;
    const right: [Slot, Slot] = [s.right[0], s.right[1]];
    right[winner] = flip(right[winner]);
    return { ...s, score, right };
  }
  if (isDoubles(s) && s.server === 1) return { ...s, server: 2, serverSlot: flip(s.serverSlot) };
  return { ...s, serving: winner, server: 1, serverSlot: isDoubles(s) ? s.right[winner] : 0 };
}

/** el canto antes de sacar: saque-resto-servidor en dobles, saque-resto en individual. */
export function callOf(s: RallyState): number[] {
  const call = [s.score[s.serving], s.score[other(s.serving)]];
  return isDoubles(s) ? [...call, s.server] : call;
}

/** si quien saca está en la mitad derecha y qué jugador del otro lado recibe (en diagonal). */
export function courtOf(s: RallyState): { serverOnRight: boolean; receiverSlot: Slot } {
  if (!isDoubles(s)) return { serverOnRight: s.score[s.serving] % 2 === 0, receiverSlot: 0 };
  const serverOnRight = s.right[s.serving] === s.serverSlot;
  const receiving = s.right[other(s.serving)];
  return { serverOnRight, receiverSlot: serverOnRight ? receiving : flip(receiving) };
}
