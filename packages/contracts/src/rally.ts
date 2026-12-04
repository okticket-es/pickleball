// marcador en vivo (t#803): un partido rally a rally. saque (side-out: solo puntúa quien saca; en dobles, dos
// servidores por lado y se empieza en 0-0-2) o rally (cada rally puntúa y quien lo gana pasa a sacar).
// las posiciones solo cambian cuando puntúa quien saca: sus dos jugadores se cruzan. de ahí salen quién saca y desde
// dónde, y quién recibe (siempre en diagonal). puro: la web guarda el estado y su historial para deshacer
import { FORMAT, SCORING, TARGET_POINTS, isFinalScore, type Format, type Scoring } from './match.js';

export type Side = 0 | 1;
export type Slot = 0 | 1;

export interface RallyState {
  format: Format;
  scoring: Scoring;
  score: [number, number];
  serving: Side;
  /** 1 o 2: número de servidor del lado que saca (solo cuenta en dobles con side-out). */
  server: 1 | 2;
  /** jugador del lado que saca (0 o 1) que tiene el saque. */
  serverSlot: Slot;
  /** jugador de cada lado que está en la mitad derecha de su campo. */
  right: [Slot, Slot];
}

const other = (s: Side): Side => (s === 0 ? 1 : 0);
const flip = (s: Slot): Slot => (s === 0 ? 1 : 0);
const twoServers = (s: Pick<RallyState, 'format' | 'scoring'>): boolean =>
  s.format === FORMAT.doubles && s.scoring === SCORING.sideout;

/** estado al empezar: en dobles con side-out, el primer lado solo tiene un servidor (0-0-2). */
export function initialRally(format: Format, scoring: Scoring, firstServing: Side = 0): RallyState {
  return { format, scoring, score: [0, 0], serving: firstServing, server: twoServers({ format, scoring }) ? 2 : 1, serverSlot: 0, right: [0, 0] };
}

/** true si el marcador ya cierra el partido. */
export const isOver = (s: RallyState): boolean => isFinalScore(s.score[0], s.score[1]);

/** lado ganador, o null si el partido sigue. */
export const winnerOf = (s: RallyState): Side | null => (isOver(s) ? (s.score[0] > s.score[1] ? 0 : 1) : null);

/** desde el 6–6 y hasta que alguien saque 2 de ventaja. */
export const isDeuce = (s: RallyState): boolean => Math.min(...s.score) >= TARGET_POINTS - 1 && !isOver(s);

/** el estado tras un rally que gana `winner`. un partido terminado no cambia. */
export function applyRally(s: RallyState, winner: Side): RallyState {
  if (isOver(s)) return s;
  const doubles = s.format === FORMAT.doubles;
  if (winner === s.serving) {
    const score: [number, number] = [s.score[0], s.score[1]];
    score[winner] += 1;
    const right: [Slot, Slot] = [s.right[0], s.right[1]];
    right[winner] = flip(right[winner]);
    return { ...s, score, right };
  }
  if (s.scoring === SCORING.rally) {
    const score: [number, number] = [s.score[0], s.score[1]];
    score[winner] += 1;
    // quien recibe y gana no se cruza: saca el que está en la mitad que pide su marcador (par, derecha)
    const serverSlot = doubles && score[winner] % 2 !== 0 ? flip(s.right[winner]) : s.right[winner];
    return { ...s, score, serving: winner, server: 1, serverSlot };
  }
  if (twoServers(s) && s.server === 1) return { ...s, server: 2, serverSlot: flip(s.serverSlot) };
  return { ...s, serving: winner, server: 1, serverSlot: doubles ? s.right[winner] : 0 };
}

/** el canto antes de sacar: saque-resto-servidor en dobles con side-out, saque-resto en el resto. */
export function callOf(s: RallyState): number[] {
  const call = [s.score[s.serving], s.score[other(s.serving)]];
  return twoServers(s) ? [...call, s.server] : call;
}

/** si quien saca está en la mitad derecha y qué jugador del otro lado recibe (en diagonal). */
export function courtOf(s: RallyState): { serverOnRight: boolean; receiverSlot: Slot } {
  if (s.format === FORMAT.singles) return { serverOnRight: s.score[s.serving] % 2 === 0, receiverSlot: 0 };
  const serverOnRight = s.right[s.serving] === s.serverSlot;
  const receiving = s.right[other(s.serving)];
  return { serverOnRight, receiverSlot: serverOnRight ? receiving : flip(receiving) };
}
