// probabilidades del marcador en vivo (t#803): con el partido a medias, qué probabilidad tiene cada lado de ganar y qué
// elo se espera que mueva a cada jugador según gane o pierda. modelo: cada punto es independiente y el lado 1 lo gana
// con la probabilidad que hace que, desde 0–0, gane el partido con la probabilidad de elo (media contra media). el elo
// de un final solo depende de quién gana y por cuánto, así que los finales se agrupan por ganador y margen (desde el
// 6–6 todos son por 2). el marcador no sigue el saque: cuenta puntos y nada más
import { expectedScore, matchElo, teamRating } from './elo.js';
import { TARGET_POINTS, WIN_BY, winnerOf, type Score, type Side } from './match.js';

// la bisección acota la probabilidad por punto a 2^-40: de sobra para un porcentaje
const BISECTION_STEPS = 40;
// probabilidad de cada final en un array plano: índice = ganador × MARGINS + margen (de 0 a TARGET_POINTS)
const MARGINS = TARGET_POINTS + 1;
const SIDE_COUNT = 2;

type Finishes = number[];

const finishOf = (winner: Side, margin: number): Finishes =>
  Array.from({ length: SIDE_COUNT * MARGINS }, (_, i) => Number(i === winner * MARGINS + margin));

const mix = (a: Finishes, b: Finishes, pA: number): Finishes => a.map((x, i) => pA * x + (1 - pA) * b[i]!);

const marginsOf = (finishes: Finishes, winner: Side): number[] =>
  finishes.slice(winner * MARGINS, (winner + 1) * MARGINS);

const sum = (values: number[]): number => values.reduce((total, v) => total + v, 0);

/** reparto de finales desde `score` si el lado 1 gana cada punto con probabilidad `q`. */
function finishesFrom(score: Readonly<Score>, q: number): Finishes {
  const memo = new Map<string, Finishes>();
  // desde un empate en el desempate gana quien antes saca WIN_BY de ventaja (la ruina del jugador)
  const deuce = q ** WIN_BY / (q ** WIN_BY + (1 - q) ** WIN_BY);
  const from = (a: number, b: number): Finishes => {
    const winner = winnerOf([a, b]);
    if (winner !== null) return finishOf(winner, Math.abs(a - b));
    if (a === b && a >= TARGET_POINTS - 1) return mix(finishOf(0, WIN_BY), finishOf(1, WIN_BY), deuce);
    const key = `${a}-${b}`;
    const known = memo.get(key);
    if (known) return known;
    const result = mix(from(a + 1, b), from(a, b + 1), q);
    memo.set(key, result);
    return result;
  };
  return from(score[0], score[1]);
}

/** probabilidad de que el lado 1 gane cada punto para que gane el partido (desde 0–0) con probabilidad `game`. */
export function pointOdds(game: number): number {
  const [lo, hi] = Array.from({ length: BISECTION_STEPS }).reduce<[number, number]>(
    ([low, high]) => {
      const mid = (low + high) / 2;
      return sum(marginsOf(finishesFrom([0, 0], mid), 0)) < game ? [mid, high] : [low, mid];
    },
    [0, 1],
  );
  return (lo + hi) / 2;
}

export interface Outcome {
  /** probabilidad de que gane este lado desde el marcador. */
  chance: number;
  /** cambio de elo esperado de cada jugador de los dos lados si gana este; null si ya no puede ganar. */
  deltas: [number[], number[]] | null;
}

/** cómo puede acabar el partido desde `score` para cada lado, con los ratings de antes de jugarlo. */
export function liveOdds(side1: readonly number[], side2: readonly number[], score: Readonly<Score>): [Outcome, Outcome] {
  const q = pointOdds(expectedScore(teamRating(side1), teamRating(side2)));
  const finishes = finishesFrom(score, q);
  const outcome = (winner: Side): Outcome => {
    const weights = marginsOf(finishes, winner);
    const chance = sum(weights);
    if (chance === 0) return { chance, deltas: null };
    // un final por `margin` vale lo mismo que 7–(7 − margin): el elo solo mira el margen
    const finals = weights.flatMap((p, margin) => {
      if (p === 0) return [];
      const lost = TARGET_POINTS - margin;
      return [{ p, elo: winner === 0 ? matchElo(side1, side2, TARGET_POINTS, lost) : matchElo(side1, side2, lost, TARGET_POINTS) }];
    });
    const expect = (side: Side): number[] =>
      finals[0]!.elo.sides[side].deltas.map(
        (_, i) => Math.round(sum(finals.map(({ p, elo }) => p * elo.sides[side].deltas[i]!)) / chance) || 0,
      );
    return { chance, deltas: [expect(0), expect(1)] };
  };
  return [outcome(0), outcome(1)];
}
