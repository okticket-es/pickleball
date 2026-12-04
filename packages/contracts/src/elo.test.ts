import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eloDelta, expectedScore, resultScore, teamRating } from './elo.js';

// el ejemplo con el que juan eligió la regla: lucía y juan (1164 de media) contra carlos y marta (1090)
const FAVOURITES = teamRating([1186, 1142]);
const UNDERDOGS = teamRating([1109, 1071]);

test('el margen decide el cambio, también para el favorito', () => {
  assert.equal(Math.round(100 * expectedScore(FAVOURITES, UNDERDOGS)), 60);
  const cases: [number, number, number][] = [[7, 5, 1], [7, 3, 6], [7, 0, 13], [9, 7, 1], [5, 7, -8], [0, 7, -19]];
  cases.forEach(([a, b, delta]) => assert.equal(eloDelta(FAVOURITES, UNDERDOGS, a, b), delta, `${a}-${b}`));
});

test('un favorito claro que gana 7–5 pierde puntos', () => {
  assert.ok(eloDelta(1164, 946, 7, 5) < 0);
});

test('el resultado es simétrico y acotado', () => {
  assert.equal(resultScore(7, 0), 1);
  assert.equal(resultScore(0, 7), 0);
  assert.equal(resultScore(9, 7), resultScore(7, 5));
  assert.equal(resultScore(7, 4) + resultScore(4, 7), 1);
});
