import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DRAW_SLACK, drawMatches, type DrawnMatch, type DrawPlayer } from './draw.js';
import { sideChance } from './elo.js';
import { FORMAT } from './match.js';

// azar con semilla (mulberry32): cada prueba es reproducible
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const SEEDS = Array.from({ length: 30 }, (_, i) => i + 1);
const pool = (ratings: number[], played: number[] = []): DrawPlayer[] =>
  ratings.map((rating, i) => ({ id: i + 1, rating, played: played[i] ?? 0 }));
const sorted = (ids: number[]) => [...ids].sort((a, b) => a - b);
// cada partido como pares de lados ordenados, para comparar sin depender del orden
const shape = (matches: DrawnMatch[]) => matches.map((m) => m.map(sorted).sort((a, b) => a[0]! - b[0]!)).sort((a, b) => a[0]![0]! - b[0]![0]!);
const spread = (players: DrawPlayer[], matches: DrawnMatch[]) => {
  const rating = new Map(players.map((p) => [p.id, p.rating]));
  const r = (ids: number[]) => ids.map((id) => rating.get(id)!);
  return Math.sqrt(matches.reduce((sum, [a, b]) => sum + (sideChance(r(a), r(b)) - 0.5) ** 2, 0) / matches.length);
};

test('cada presente juega o descansa una vez; descansa quien no cabe en un partido completo', () => {
  const cases = [
    [8, FORMAT.doubles, 2, 0],
    [6, FORMAT.doubles, 1, 2],
    [3, FORMAT.doubles, 0, 3],
    [5, FORMAT.singles, 2, 1],
  ] as const;
  cases.forEach(([n, format, matches, benched]) => {
    const players = pool(Array.from({ length: n }, (_, i) => 900 + 37 * i));
    const draw = drawMatches(players, format, seeded(n));
    assert.equal(draw.matches.length, matches);
    assert.equal(draw.bench.length, benched);
    const size = format === FORMAT.doubles ? 2 : 1;
    draw.matches.forEach((m) => m.forEach((side) => assert.equal(side.length, size)));
    assert.deepEqual(sorted([...draw.matches.flat(2), ...draw.bench]), players.map((p) => p.id));
  });
});

test('dobles: sale siempre el reparto igualado cuando los otros quedan lejos', () => {
  // 1400+900 contra 1300+1000 es 50 %; 1400+1000 contra 1300+900 ya es 64 %
  const players = pool([1400, 1300, 1000, 900]);
  SEEDS.forEach((seed) => assert.deepEqual(shape(drawMatches(players, FORMAT.doubles, seeded(seed)).matches), [[[1, 4], [2, 3]]]));
});

test('individual: cada uno juega con quien tiene más cerca', () => {
  const players = pool([1500, 1490, 1000, 990]);
  SEEDS.forEach((seed) => assert.deepEqual(shape(drawMatches(players, FORMAT.singles, seeded(seed)).matches), [[[1], [2]], [[3], [4]]]));
});

test('con todos al mismo elo es un sorteo puro: parejas y descansos cambian de una vez a otra', () => {
  const even = pool(Array(8).fill(1000));
  const rounds = new Set(SEEDS.map((seed) => JSON.stringify(shape(drawMatches(even, FORMAT.doubles, seeded(seed)).matches))));
  assert.ok(rounds.size > SEEDS.length / 2, `solo ${rounds.size} rondas distintas`);
  const five = pool(Array(5).fill(1000));
  const benched = new Set(SEEDS.map((seed) => drawMatches(five, FORMAT.doubles, seeded(seed)).bench[0]));
  assert.equal(benched.size, five.length);
});

test('descansa quien más partidos lleva hoy; entre los que llevan los mismos, al azar', () => {
  // 1 y 2 aún no han jugado: juegan siempre. de los cuatro que llevan uno, descansan dos, y cada uno alguna vez
  const players = pool(Array(6).fill(1000), [0, 0, 1, 1, 1, 1]);
  const draws = SEEDS.map((seed) => drawMatches(players, FORMAT.doubles, seeded(seed)));
  draws.forEach((d) => assert.ok(d.bench.every((id) => id > 2), `descansa ${d.bench}`));
  assert.deepEqual(sorted([...new Set(draws.flatMap((d) => d.bench))]), [3, 4, 5, 6]);
  // quien lleva dos descansa antes que quien lleva uno
  const tired = pool(Array(5).fill(1000), [1, 1, 1, 1, 2]);
  SEEDS.forEach((seed) => assert.deepEqual(drawMatches(tired, FORMAT.doubles, seeded(seed)).bench, [5]));
});

test('el favorito de cada partido va primero (lado pequeño); a la par, cualquiera de los dos', () => {
  const players = pool([1500, 1490, 1000, 990]);
  const rating = (id: number) => players[id - 1]!.rating;
  SEEDS.forEach((seed) =>
    drawMatches(players, FORMAT.singles, seeded(seed)).matches.forEach(([one, two]) =>
      assert.ok(rating(one[0]!) > rating(two[0]!), `${one} contra ${two}`),
    ),
  );
  // 1400 + 900 contra 1300 + 1000: misma media, así que unas veces empieza cada pareja
  const even = pool([1400, 1300, 1000, 900]);
  const firsts = SEEDS.map((seed) => drawMatches(even, FORMAT.doubles, seeded(seed)).matches[0]![0].includes(1));
  assert.ok(firsts.includes(true) && firsts.includes(false));
});

test('el sorteo queda a menos de DRAW_SLACK del mejor reparto posible (comparado con probarlos todos)', () => {
  // todos los órdenes de 8 jugadores cubren todos los repartos en dos partidos de dobles
  const permutations = (items: DrawPlayer[]): DrawPlayer[][] =>
    items.length <= 1 ? [items] : items.flatMap((p, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [p, ...rest]));
  const ids = (ps: DrawPlayer[]) => ps.map((p) => p.id);
  [7, 8, 9].forEach((seed) => {
    const random = seeded(seed);
    const players = pool(Array.from({ length: 8 }, () => Math.round(800 + random() * 600)));
    const best = Math.min(
      ...permutations(players).map((o) => spread(players, [[ids(o.slice(0, 2)), ids(o.slice(2, 4))], [ids(o.slice(4, 6)), ids(o.slice(6, 8))]])),
    );
    SEEDS.slice(0, 10).forEach((s) => {
      const drawn = spread(players, drawMatches(players, FORMAT.doubles, seeded(s)).matches);
      assert.ok(drawn <= best + DRAW_SLACK + 1e-9, `semilla ${seed}/${s}: ${drawn} frente a ${best}`);
    });
  });
});
