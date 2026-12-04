import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSeason, seasonOf } from './season.js';

test('la temporada sale de la hora de madrid', () => {
  assert.equal(seasonOf(Date.UTC(2026, 9, 1, 0, 0)), '2026-Q4');
  assert.equal(seasonOf(Date.UTC(2026, 11, 31, 23, 30)), '2027-Q1');
});

test('parseSeason da sus meses o null', () => {
  assert.deepEqual(parseSeason('2026-Q4'), { key: '2026-Q4', year: 2026, quarter: 4, firstMonth: 10, lastMonth: 12 });
  assert.equal(parseSeason('2026-Q5'), null);
});
