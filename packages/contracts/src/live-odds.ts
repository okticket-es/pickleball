// probabilidades del marcador en vivo (t#803): con el partido a medias, qué probabilidad tiene cada lado de ganar y qué
// elo se espera que mueva a cada jugador según gane o pierda. modelo: cada punto es independiente y el lado 1 lo gana
// con la probabilidad que hace que, desde 0–0, gane el partido con la probabilidad de elo (media contra media). el elo
// de un final depende del margen y, pasado el 7, de hasta dónde se alargó (extraTimeFactor), así que se lleva el reparto
// por marcador final; el desempate desde cada empate se resuelve en cerrado. el marcador no sigue el saque: cuenta
// puntos y nada más. a un punto de cerrarlo, el elo de ganar ese punto ya se sabe: sale exacto y no el esperado
import { matchElo, sideChance } from './elo.js';
import { TARGET_POINTS, WIN_BY, winnerOf, type Score, type Side } from './match.js';

// la bisección acota la probabilidad por punto a 2^-40: de sobra para un porcentaje
const BISECTION_STEPS = 40;
// el desempate se corta donde lo que queda por jugar pesa menos que esto
const DEUCE_TAIL = 1e-9;

interface Final {
  score: Score;
  p: number;
}
// finales, o empates del desempate desde los que se sigue en cerrado, con su probabilidad y por marcador
type Exits = Map<string, Final>;

const exitAt = (score: Score): Exits => new Map([[score.join('-'), { score, p: 1 }]]);

function mix(a: Exits, b: Exits, pA: number): Exits {
  const out: Exits = new Map();
  const add = (weight: number) => ({ score, p }: Final, key: string) =>
    out.set(key, { score, p: (out.get(key)?.p ?? 0) + weight * p });
  a.forEach(add(pA));
  b.forEach(add(1 - pA));
  return out;
}

const sum = (values: number[]): number => values.reduce((total, v) => total + v, 0);

const isDeuceTie = ([a, b]: Readonly<Score>): boolean => a === b && a >= TARGET_POINTS - 1;

/**
 * finales desde el empate `tie`–`tie` del desempate. con WIN_BY = 2, de cada dos puntos o uno gana los dos o se empata
 * uno más arriba: el empate se repite en geométrica. a quién le cae es la ruina del jugador.
 */
function deuceFinals(tie: number, q: number): Final[] {
  const [one, two] = [q ** WIN_BY, (1 - q) ** WIN_BY];
  const back = 1 - one - two;
  const levels = back > 0 ? Math.ceil(Math.log(DEUCE_TAIL) / Math.log(back)) : 1;
  const weights = Array.from({ length: levels }, (_, j) => back ** j);
  const [total, win] = [sum(weights), one / (one + two)];
  return weights.flatMap((w, j) => {
    const [hi, lo] = [tie + j + WIN_BY, tie + j];
    return [
      { score: [hi, lo] as Score, p: (w / total) * win },
      { score: [lo, hi] as Score, p: (w / total) * (1 - win) },
    ];
  });
}

/** reparto de finales desde `score` si el lado 1 gana cada punto con probabilidad `q`. */
function finalsFrom(score: Readonly<Score>, q: number): Final[] {
  const memo = new Map<string, Exits>();
  const from = (a: number, b: number): Exits => {
    if (winnerOf([a, b]) !== null || isDeuceTie([a, b])) return exitAt([a, b]);
    const key = `${a}-${b}`;
    const known = memo.get(key);
    if (known) return known;
    const result = mix(from(a + 1, b), from(a, b + 1), q);
    memo.set(key, result);
    return result;
  };
  return [...from(score[0], score[1]).values()].flatMap((exit) =>
    isDeuceTie(exit.score) ? deuceFinals(exit.score[0], q).map((f) => ({ score: f.score, p: exit.p * f.p })) : [exit],
  );
}

const wonBy = (finals: Final[], winner: Side): Final[] => finals.filter((f) => f.p > 0 && winnerOf(f.score) === winner);

/** probabilidad de que el lado 1 gane cada punto para que gane el partido (desde 0–0) con probabilidad `game`. */
export function pointOdds(game: number): number {
  const [lo, hi] = Array.from({ length: BISECTION_STEPS }).reduce<[number, number]>(
    ([low, high]) => {
      const mid = (low + high) / 2;
      return sum(wonBy(finalsFrom([0, 0], mid), 0).map((f) => f.p)) < game ? [mid, high] : [low, mid];
    },
    [0, 1],
  );
  return (lo + hi) / 2;
}

export interface Outcome {
  /** probabilidad de que gane este lado desde el marcador. */
  chance: number;
  /** cambio de elo de cada jugador de los dos lados si gana este; null si ya no puede ganar. */
  deltas: [number[], number[]] | null;
  /** deltas es el de cerrar el partido con el siguiente punto (o el del partido ya cerrado); si no, el esperado. */
  exact: boolean;
}

const afterPoint = ([a, b]: Readonly<Score>, side: Side): Score => (side === 0 ? [a + 1, b] : [a, b + 1]);

/** cómo puede acabar el partido desde `score` para cada lado, con los ratings de antes de jugarlo. */
export function liveOdds(side1: readonly number[], side2: readonly number[], score: Readonly<Score>): [Outcome, Outcome] {
  const finals = finalsFrom(score, pointOdds(sideChance(side1, side2)));
  const over = winnerOf(score) !== null;
  const outcome = (winner: Side): Outcome => {
    const won = wonBy(finals, winner);
    const chance = sum(won.map((f) => f.p));
    if (chance === 0) return { chance, deltas: null, exact: false };
    const [a, b] = over ? score : afterPoint(score, winner);
    if (winnerOf([a, b]) === winner) {
      const { sides } = matchElo(side1, side2, a, b);
      return { chance, deltas: [sides[0].deltas, sides[1].deltas], exact: true };
    }
    const elos = won.map(({ score: [x, y], p }) => ({ p, elo: matchElo(side1, side2, x, y) }));
    const expect = (side: Side): number[] =>
      elos[0]!.elo.sides[side].deltas.map(
        (_, i) => Math.round(sum(elos.map(({ p, elo }) => p * elo.sides[side].deltas[i]!)) / chance) || 0,
      );
    return { chance, deltas: [expect(0), expect(1)], exact: false };
  };
  return [outcome(0), outcome(1)];
}
