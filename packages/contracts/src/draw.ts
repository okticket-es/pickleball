// sorteo de partidos (t#803, juan 15/12): de los presentes, los partidos más igualados posibles, pero al azar.
// - descansa quien no cabe en un partido completo: quien más partidos lleva hoy (juan, 22/12: que nadie se quede fuera
//   demasiado) y, a igualdad, al azar. sin mirar el elo: así no descansan siempre los extremos
// - el resto se reparte para que cada partido quede cerca del 50 % (sideChance, la misma previsión que el marcador a 0–0):
//   reinicios al azar y, en cada uno, intercambios de jugadores mientras mejoren. entre los repartos casi tan buenos como
//   el mejor (su desviación media del 50 % lo supera en menos de DRAW_SLACK) se elige uno al azar
// - la pista tiene un lado pequeño, el peor, y en él juega el favorito de cada partido (juan, 23/12); a la par, al azar
// con todos al mismo elo (inicio de temporada) es un sorteo puro
import { sideChance } from './elo.js';
import { PLAYERS_PER_SIDE, type Format, type Side } from './match.js';

export const DRAW_SLACK = 0.03;
const RESTARTS = 64;
const EVEN = 0.5;
// un intercambio que mejora menos que esto es ruido de coma flotante: sin él la búsqueda podría no acabar
const EPSILON = 1e-12;

export interface DrawPlayer {
  id: number;
  rating: number;
  /** partidos que lleva hoy: juega antes quien menos. */
  played: number;
}

/** un partido del sorteo: los ids de cada lado, el favorito primero (juega en SMALL_SIDE). */
export type DrawnMatch = [number[], number[]];

/** lado de la pista de cada equipo de un DrawnMatch por su posición: el pequeño, el peor, es del favorito. */
export const SMALL_SIDE: Side = 0;

export interface Draw {
  matches: DrawnMatch[];
  /** quienes no caben en un partido completo. */
  bench: number[];
}

interface Settled {
  order: DrawPlayer[];
  cost: number;
}

/** copia mezclada (fisher-yates). */
function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

// en un orden, cada partido son 2 × size posiciones seguidas: primero un lado y luego el otro
const matchesOf = (order: readonly DrawPlayer[], size: number): DrawPlayer[][][] =>
  Array.from({ length: order.length / (2 * size) }, (_, m) => [0, 1].map((s) => order.slice((2 * m + s) * size, (2 * m + s + 1) * size)));

const matchCost = (order: readonly DrawPlayer[], match: number, size: number): number => {
  const [one, two] = [0, 1].map((s) => order.slice((2 * match + s) * size, (2 * match + s + 1) * size).map((p) => p.rating));
  return (sideChance(one!, two!) - EVEN) ** 2;
};

/** desde un orden, intercambia jugadores de lados distintos mientras baje el coste (suma de cuadrados al 50 %). */
function settle(start: readonly DrawPlayer[], size: number): Settled {
  const order = [...start];
  const perMatch = 2 * size;
  const costs = Array.from({ length: order.length / perMatch }, (_, m) => matchCost(order, m, size));
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < order.length; i++) {
      for (let j = i + 1; j < order.length; j++) {
        if (Math.floor(i / size) === Math.floor(j / size)) continue;
        const touched = [...new Set([Math.floor(i / perMatch), Math.floor(j / perMatch)])];
        const before = touched.reduce((sum, m) => sum + costs[m]!, 0);
        [order[i], order[j]] = [order[j]!, order[i]!];
        const after = touched.map((m) => matchCost(order, m, size));
        if (after.reduce((sum, c) => sum + c, 0) < before - EPSILON) {
          touched.forEach((m, k) => (costs[m] = after[k]!));
          improved = true;
        } else {
          [order[i], order[j]] = [order[j]!, order[i]!];
        }
      }
    }
  }
  return { order, cost: costs.reduce((sum, c) => sum + c, 0) };
}

// el mismo reparto con otro orden de lados o de partidos es el mismo: una clave para no contarlo dos veces
const keyOf = (order: readonly DrawPlayer[], size: number): string =>
  matchesOf(order, size)
    .map((sides) => sides.map((side) => side.map((p) => p.id).sort((a, b) => a - b).join(',')).sort().join('v'))
    .sort()
    .join('|');

/** los partidos de una ronda: los más igualados posibles con algo de azar, y quién descansa. */
export function drawMatches(players: readonly DrawPlayer[], format: Format, random: () => number = Math.random): Draw {
  const size = PLAYERS_PER_SIDE[format];
  // sort es estable: a igualdad de partidos queda el orden de la mezcla
  const mixed = shuffle(players, random).sort((a, b) => a.played - b.played);
  const playing = mixed.length - (mixed.length % (2 * size));
  const bench = mixed.slice(playing).map((p) => p.id);
  if (playing === 0) return { matches: [], bench };
  const found = new Map<string, Settled>();
  Array.from({ length: RESTARTS }, () => settle(shuffle(mixed.slice(0, playing), random), size)).forEach((s) =>
    found.set(keyOf(s.order, size), s),
  );
  // desviación media de cada partido respecto al 50 %, en las mismas unidades que DRAW_SLACK
  const spread = (s: Settled) => Math.sqrt(s.cost / (playing / (2 * size)));
  const best = Math.min(...[...found.values()].map(spread));
  const near = [...found.values()].filter((s) => spread(s) <= best + DRAW_SLACK);
  const chosen = near[Math.floor(random() * near.length)]!;
  const favouriteFirst = ([one, two]: DrawPlayer[][]): DrawPlayer[][] => {
    const chance = sideChance(one!.map((p) => p.rating), two!.map((p) => p.rating));
    return chance > EVEN || (chance === EVEN && random() < EVEN) ? [one!, two!] : [two!, one!];
  };
  const matches = matchesOf(chosen.order, size).map(
    (sides) => favouriteFirst(sides).map((side) => side.map((p) => p.id)) as DrawnMatch,
  );
  return { matches, bench };
}
