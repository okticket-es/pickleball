import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MATCH_ERROR, isFinalScore, matchError, playedAtError } from './match.js';
import { initialsOf, shortName } from './names.js';

test('un partido acaba en 7 con 2 de ventaja, o más allá del 6–6 al sacar 2', () => {
  const finals = [[7, 0], [7, 5], [5, 7], [8, 6], [9, 7], [12, 10]];
  const open = [[6, 6], [7, 6], [6, 5], [9, 6], [8, 5], [7, 7], [0, 0], [-1, 7], [7.5, 5]];
  finals.forEach(([a, b]) => assert.equal(isFinalScore(a!, b!), true, `${a}-${b}`));
  open.forEach(([a, b]) => assert.equal(isFinalScore(a!, b!), false, `${a}-${b}`));
});

test('matchError da el primer incumplimiento', () => {
  const base = { format: 'doubles' as const, side1: [1, 2], side2: [3, 4], score1: 7, score2: 4 };
  assert.equal(matchError(base), null);
  assert.equal(matchError({ ...base, side2: [3] }), MATCH_ERROR.sideSize);
  assert.equal(matchError({ ...base, side2: [3, 1] }), MATCH_ERROR.repeatedPlayer);
  assert.equal(matchError({ ...base, score2: 7 }), MATCH_ERROR.tie);
  assert.equal(matchError({ ...base, score2: 6 }), MATCH_ERROR.score);
  assert.equal(matchError({ format: 'singles', side1: [1], side2: [2], score1: 9, score2: 11 }), null);
});

test('un partido nuevo solo puede ser de hoy o de ayer (hora de madrid), nunca del futuro', () => {
  // 23 dic de 2026 a las 00:30 en madrid: ayer empieza el 22 a las 00:00 (23:00 utc del 21)
  const now = Date.UTC(2026, 11, 22, 23, 30);
  const at = (iso: string) => Date.parse(iso);
  assert.equal(playedAtError(now, now), null);
  assert.equal(playedAtError(at('2026-12-21T23:00:00Z'), now), null);
  assert.equal(playedAtError(at('2026-12-21T22:59:00Z'), now), MATCH_ERROR.playedAt);
  assert.equal(playedAtError(now + 60_000, now), null);
  assert.equal(playedAtError(now + 3_600_000, now), MATCH_ERROR.playedAt);
  // el día después del cambio de hora de marzo (el 29 tiene 23 h) sigue dejando solo el día anterior
  const spring = Date.UTC(2026, 2, 29, 22, 30);
  assert.equal(playedAtError(at('2026-03-28T23:00:00Z'), spring), null);
  assert.equal(playedAtError(at('2026-03-28T22:30:00Z'), spring), MATCH_ERROR.playedAt);
});

test('nombres cortos e iniciales', () => {
  assert.equal(shortName('Juan Mier Montoto'), 'Juan M.');
  assert.equal(shortName('  Lucía  '), 'Lucía');
  assert.equal(initialsOf('juan mier montoto'), 'JM');
});
