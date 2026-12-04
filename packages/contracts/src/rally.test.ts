import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyRally, callOf, courtOf, initialRally, isDeuce, isOver, winnerOf, type RallyState, type Side } from './rally.js';

const play = (s: RallyState, rallies: Side[]): RallyState => rallies.reduce(applyRally, s);

test('dobles con side-out: 0-0-2, cambio de saque y cruce al puntuar', () => {
  const start = initialRally('doubles');
  assert.deepEqual(callOf(start), [0, 0, 2]);
  const sideOut = applyRally(start, 1);
  assert.equal(sideOut.serving, 1);
  assert.deepEqual(callOf(sideOut), [0, 0, 1]);
  const scored = applyRally(sideOut, 1);
  assert.deepEqual(scored.score, [0, 1]);
  assert.deepEqual(courtOf(scored), { serverOnRight: false, receiverSlot: 1 });
  const firstFault = applyRally(scored, 0);
  assert.deepEqual(callOf(firstFault), [1, 0, 2]);
  assert.equal(firstFault.serverSlot, 1);
  assert.equal(applyRally(firstFault, 0).serving, 0);
});

test('desde el 6–6 se sigue hasta sacar 2 de ventaja', () => {
  const tied: RallyState = { ...initialRally('doubles'), score: [6, 6], server: 1 };
  assert.equal(isDeuce(tied), true);
  const ahead = applyRally(tied, 0);
  assert.equal(isOver(ahead), false);
  const done = applyRally(ahead, 0);
  assert.equal(winnerOf(done), 0);
  assert.equal(applyRally(done, 1), done);
});

test('individual: un solo servidor, el saque pasa al primer fallo', () => {
  const s = play(initialRally('singles'), [0, 1, 1, 0]);
  assert.deepEqual(s.score, [1, 1]);
  assert.equal(s.serving, 0);
  assert.deepEqual(callOf(s), [1, 1]);
  assert.deepEqual(courtOf(s), { serverOnRight: false, receiverSlot: 0 });
});
