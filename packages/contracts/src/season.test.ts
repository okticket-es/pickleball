import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayOf, parseSeason, seasonOf } from './season.js';

test('la temporada sale de la hora de madrid', () => {
  assert.equal(seasonOf(Date.UTC(2026, 9, 1, 0, 0)), '2026-Q4');
  assert.equal(seasonOf(Date.UTC(2026, 11, 31, 23, 30)), '2027-Q1');
});

test('parseSeason da sus meses o null', () => {
  assert.deepEqual(parseSeason('2026-Q4'), { key: '2026-Q4', year: 2026, quarter: 4, firstMonth: 10, lastMonth: 12 });
  assert.equal(parseSeason('2026-Q5'), null);
});

test('el día también es el de madrid, en invierno (+1) y en verano (+2)', () => {
  assert.equal(dayOf(Date.parse('2026-12-09T22:59:00Z')), '2026-12-09');
  assert.equal(dayOf(Date.parse('2026-12-09T23:00:00Z')), '2026-12-10');
  assert.equal(dayOf(Date.parse('2026-07-01T21:59:00Z')), '2026-07-01');
  assert.equal(dayOf(Date.parse('2026-07-01T22:00:00Z')), '2026-07-02');
});
