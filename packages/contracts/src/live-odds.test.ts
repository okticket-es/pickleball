import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expectedScore, matchElo } from './elo.js';
import { liveOdds, pointOdds } from './live-odds.js';

const EVEN: [number[], number[]] = [
  [1000, 1000],
  [1000, 1000],
];
const close = (actual: number, expected: number, tolerance = 1e-6) =>
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} ≉ ${expected}`);

test('entre iguales cada punto y el partido son a cara o cruz', () => {
  close(pointOdds(0.5), 0.5);
  const [one, two] = liveOdds(...EVEN, [0, 0]);
  close(one.chance, 0.5);
  close(two.chance, 0.5);
  assert.deepEqual(one.deltas?.[0], two.deltas?.[1]);
  assert.deepEqual(one.deltas?.[1], two.deltas?.[0]);
});

test('desde 0–0, la probabilidad de ganar es la de elo (media contra media)', () => {
  const [one] = liveOdds([1200, 1200], [1000, 1000], [0, 0]);
  close(one.chance, expectedScore(1200, 1000));
  assert.ok(pointOdds(expectedScore(1200, 1000)) > 0.5);
});

test('ir por delante sube la probabilidad y el elo esperado queda entre ganar por 2 y el 7–0', () => {
  const chances = [[2, 2], [3, 2], [4, 2], [5, 2]].map((s) => liveOdds(...EVEN, s as [number, number])[0].chance);
  chances.slice(1).forEach((c, i) => assert.ok(c > chances[i]!, `${c} ≤ ${chances[i]}`));
  assert.ok(chances.at(-1)! < 1);
  const [start] = liveOdds(...EVEN, [0, 0]);
  const [byTwo, rout] = [matchElo(...EVEN, 7, 5), matchElo(...EVEN, 7, 0)];
  const ifWin = start.deltas![0][0]!;
  assert.ok(ifWin > byTwo.sides[0].deltas[0]! && ifWin < rout.sides[0].deltas[0]!);
});

test('en el desempate se espera menos que con un 8–6, y menos cuanto más se alarga', () => {
  const [one, two] = liveOdds(...EVEN, [6, 6]);
  close(one.chance, 0.5);
  const ifWin = one.deltas![0][0]!;
  assert.ok(ifWin < matchElo(...EVEN, 8, 6).sides[0].deltas[0]! && ifWin > matchElo(...EVEN, 14, 12).sides[0].deltas[0]!);
  assert.deepEqual(one.deltas, [two.deltas![1], two.deltas![0]]);
  const [later] = liveOdds(...EVEN, [10, 10]);
  assert.ok(later.deltas![0][0]! < ifWin);
  const [ahead] = liveOdds(...EVEN, [9, 8]);
  close(ahead.chance, 0.75);
});

test('a un punto de cerrar sale el elo exacto de ese punto; el resto, el esperado', () => {
  const [ana, rivals] = [[1300, 900], [1100, 1100]];
  const exactAt = (a: number, b: number) => matchElo(ana, rivals, a, b).sides.map((s) => s.deltas);
  const [one, two] = liveOdds(ana, rivals, [6, 3]);
  assert.deepEqual([one.exact, one.deltas], [true, exactAt(7, 3)]);
  assert.equal(two.exact, false);
  const [deuceOne, deuceTwo] = liveOdds(ana, rivals, [8, 9]);
  assert.deepEqual([deuceOne.exact, deuceTwo.exact, deuceTwo.deltas], [false, true, exactAt(8, 10)]);
  assert.ok(liveOdds(ana, rivals, [6, 6]).every((o) => !o.exact));
});

test('con el partido acabado sale el elo exacto y el perdedor ya no puede ganar', () => {
  const [ana, rivals] = [[1300, 900], [1100, 1100]];
  const [one, two] = liveOdds(ana, rivals, [7, 4]);
  assert.equal(one.chance, 1);
  assert.deepEqual(one.deltas, matchElo(ana, rivals, 7, 4).sides.map((s) => s.deltas));
  assert.equal(one.exact, true);
  assert.deepEqual(two, { chance: 0, deltas: null, exact: false });
});
