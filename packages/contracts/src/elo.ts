// elo de pickleball (t#803; reglas de juan del 09/12). en un partido, cada jugador:
// - espera ganar según SU elo frente a la media de los rivales. en dobles cuenta también el compañero, la mitad que uno
//   mismo (juan, 23/12): se mide con (2 × su elo + el del compañero) / 3, así que ganar con un compañero mucho peor da
//   más y con uno mejor, menos
// - gana 1 o pierde 0, como el elo clásico, así que quien gana nunca pierde puntos
// - y el margen multiplica el cambio con el factor de margin of victory de fivethirtyeight (sus modelos de nfl y nba):
//   ln(margen + 1), con rendimientos decrecientes, normalizado para que la victoria más ajustada posible (por 2) valga
//   ×1 y corregido por la ventaja de elo del ganador (2,2 / (ventaja × 0,001 + 2,2)): la paliza del favorito cuenta
//   menos y la del tapado más, lo que evita que los favoritos se inflen.
// - pasado el 7 (desempate desde el 6–6) el factor se multiplica por 7 / puntos del ganador (juan, 23/12): 8–6 ×0,88,
//   14–12 ×0,5. cuanto más se alarga, más igualado estuvo y menos mueve
// cambio = K × factor × (resultado − esperado). no es de suma cero: cada uno se mide con los rivales por su cuenta.
// fuera de los partidos, quien no juega con regularidad pierde ABSENCE_PENALTY por cada día con partidos de la modalidad
// en que no juega, desde el ABSENCE_GRACE_DAYS + 1 seguido (juan, 23/12). los días sin partidos no cuentan
import { TARGET_POINTS, WIN_BY } from './match.js';

export const ELO_BASE = 1000;
export const ELO_K = 64;
const ELO_SCALE = 400;
const MOV_DAMPING = 2.2;
const MOV_DAMPING_PER_POINT = 0.001;
// la corrección deja de tener sentido (y divide por cero) con ventajas de miles de puntos: se acota
const MAX_EDGE = 1000;
/** peso del compañero frente al propio en lo que espera cada jugador. */
export const PARTNER_WEIGHT = 0.5;
/** días con partidos seguidos sin jugar que no cuestan nada. */
export const ABSENCE_GRACE_DAYS = 2;
export const ABSENCE_PENALTY = 10;

/** lo que cuesta el día con partidos número `streak` seguido en que no se juega. */
export const absencePenalty = (streak: number): number => (streak > ABSENCE_GRACE_DAYS ? ABSENCE_PENALTY : 0);

/** probabilidad de que gane quien tiene `rating` frente a `opponent`. */
export const expectedScore = (rating: number, opponent: number): number =>
  1 / (1 + 10 ** ((opponent - rating) / ELO_SCALE));

/** media de un lado (en individual, el propio rating). */
export const teamRating = (ratings: readonly number[]): number =>
  ratings.reduce((sum, r) => sum + r, 0) / ratings.length;

/** probabilidad de que gane el lado 1: su media frente a la de los rivales (lo que esperan el marcador y el sorteo). */
export const sideChance = (side1: readonly number[], side2: readonly number[]): number =>
  expectedScore(teamRating(side1), teamRating(side2));

/** factor del margen: ×1 si se gana por 2, ~×1,9 con un 7–0; menos si ganó el favorito (`winnerEdge` > 0), más si el tapado. */
export function marginMultiplier(margin: number, winnerEdge: number): number {
  const mov = Math.log(Math.max(margin, WIN_BY) + 1) / Math.log(WIN_BY + 1);
  const edge = Math.max(-MAX_EDGE, Math.min(MAX_EDGE, winnerEdge));
  return (mov * MOV_DAMPING) / (edge * MOV_DAMPING_PER_POINT + MOV_DAMPING);
}

/** factor de la prórroga: ×1 al ganar a TARGET_POINTS; pasado, TARGET_POINTS / puntos del ganador. */
export const extraTimeFactor = (winnerPoints: number): number => TARGET_POINTS / Math.max(winnerPoints, TARGET_POINTS);

/** el elo con el que se mide cada jugador de un lado: el suyo y, con PARTNER_WEIGHT, la media de sus compañeros. */
export const effectiveRatings = (ratings: readonly number[]): number[] =>
  ratings.map((own, i) => {
    const partners = ratings.filter((_, j) => j !== i);
    return partners.length ? (own + PARTNER_WEIGHT * teamRating(partners)) / (1 + PARTNER_WEIGHT) : own;
  });

export interface SideElo {
  /** probabilidad de ganar de cada jugador (su elo efectivo frente a la media de los rivales). */
  expected: number[];
  /** cambio de elo de cada jugador, en el orden de sus ratings. */
  deltas: number[];
}

export interface MatchElo {
  multiplier: number;
  sides: [SideElo, SideElo];
}

/** lo que mueve un partido: los ratings de cada lado ANTES de jugarlo y el marcador. */
export function matchElo(side1: readonly number[], side2: readonly number[], score1: number, score2: number): MatchElo {
  const [avg1, avg2] = [teamRating(side1), teamRating(side2)];
  const won1 = score1 > score2;
  const multiplier =
    marginMultiplier(Math.abs(score1 - score2), won1 ? avg1 - avg2 : avg2 - avg1) * extraTimeFactor(Math.max(score1, score2));
  const side = (ratings: readonly number[], rivals: number, won: boolean): SideElo => {
    const expected = effectiveRatings(ratings).map((r) => expectedScore(r, rivals));
    return { expected, deltas: expected.map((e) => Math.round(ELO_K * multiplier * (Number(won) - e)) || 0) };
  };
  return { multiplier, sides: [side(side1, avg2, won1), side(side2, avg1, !won1)] };
}
