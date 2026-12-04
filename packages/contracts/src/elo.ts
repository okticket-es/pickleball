// elo por resultado (t#803, decisión de juan): el marcador cuenta como una fracción de victoria según el margen
// (0,5 ± 0,5 × margen / 7) y el cambio es k × (resultado − esperado), de suma cero entre los dos lados.
// un favorito que gana por poco puede perder uno o dos puntos, como en dupr. en dobles, la media del equipo
import { TARGET_POINTS } from './match.js';

export const ELO_BASE = 1000;
export const ELO_K = 32;
const ELO_SCALE = 400;
const DRAW = 0.5;

/** probabilidad de que gane quien tiene `rating` frente a `opponent`. */
export const expectedScore = (rating: number, opponent: number): number =>
  1 / (1 + 10 ** ((opponent - rating) / ELO_SCALE));

/** lo que vale el marcador para el lado 1: 7–0 = 1, 7–5 o 9–7 ≈ 0,64, 5–7 ≈ 0,36. */
export function resultScore(score1: number, score2: number): number {
  const margin = Math.min(Math.abs(score1 - score2), TARGET_POINTS);
  return DRAW + (Math.sign(score1 - score2) * DRAW * margin) / TARGET_POINTS;
}

/** rating de un lado: la media de sus jugadores. */
export const teamRating = (ratings: readonly number[]): number =>
  ratings.reduce((sum, r) => sum + r, 0) / ratings.length;

/** cambio de elo de cada jugador del lado 1; el lado 2 recibe el opuesto. */
export const eloDelta = (rating1: number, rating2: number, score1: number, score2: number): number =>
  Math.round(ELO_K * (resultScore(score1, score2) - expectedScore(rating1, rating2))) || 0;
