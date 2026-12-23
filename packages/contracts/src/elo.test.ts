import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ELO_K, expectedScore, extraTimeFactor, marginMultiplier, matchElo } from './elo.js';

const deltas = (a: number[], b: number[], s1: number, s2: number) => matchElo(a, b, s1, s2).sides.map((s) => s.deltas);

test('partido igualado: la victoria por 2 vale K / 2 y el margen multiplica con rendimientos decrecientes', () => {
  const even = [1000, 1000];
  assert.deepEqual(deltas(even, even, 7, 5), [[32, 32], [-32, -32]]);
  assert.deepEqual(deltas(even, even, 7, 3), [[47, 47], [-47, -47]]);
  assert.deepEqual(deltas(even, even, 7, 0), [[61, 61], [-61, -61]]);
});

test('pasado el 7 mueve menos cuanto más se alarga: × 7 / puntos del ganador', () => {
  const even = [1000, 1000];
  assert.equal(extraTimeFactor(7), 1);
  assert.equal(extraTimeFactor(14), 0.5);
  assert.deepEqual(deltas(even, even, 8, 6), [[28, 28], [-28, -28]]);
  assert.deepEqual(deltas(even, even, 9, 7), [[25, 25], [-25, -25]]);
  assert.deepEqual(deltas(even, even, 12, 14), [[-16, -16], [16, 16]]);
  assert.equal(matchElo(even, even, 7, 9).multiplier, 7 / 9);
});

test('cada jugador con su propio elo frente a la media de los rivales (el ejemplo de juan)', () => {
  // ana 1300 y pablo 900 contra dos de 1100: parejas iguales de media, pero ana esperaba ganar un 76 % y pablo un 24 %
  assert.deepEqual(deltas([1300, 900], [1100, 1100], 7, 5), [[15, 49], [-32, -32]]);
});

test('quien gana nunca pierde puntos, ni siendo muy favorito y ganando por la mínima', () => {
  const [winners] = deltas([1400, 1300], [900, 950], 7, 5);
  winners!.forEach((d) => assert.ok(d >= 0, String(d)));
});

test('la corrección de fivethirtyeight: la misma paliza cuenta más si la da el tapado', () => {
  assert.equal(marginMultiplier(2, 0), 1);
  assert.ok(marginMultiplier(5, -150) > marginMultiplier(5, 0));
  assert.ok(marginMultiplier(5, 150) < marginMultiplier(5, 0));
  assert.ok(Number.isFinite(marginMultiplier(7, -5000)));
});

test('individual: el mismo cálculo con un jugador por lado', () => {
  // ganó el favorito por 100: el factor baja a 2,2 / 2,3
  const change = Math.round(ELO_K * marginMultiplier(2, 100) * (1 - expectedScore(1100, 1000)));
  assert.equal(change, 22);
  assert.deepEqual(deltas([1100], [1000], 7, 5), [[change], [-change]]);
});
