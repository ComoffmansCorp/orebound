import test from 'node:test';
import assert from 'node:assert/strict';
import { demo } from '../js/demo.js';
import { readSave, serialize } from '../js/plans.js';
import { advance, BUILDINGS, power, step } from '../js/sim.js';

test('third slot showcase loads independently, launches and continues in free play', () => {
  const s = readSave(demo);
  assert.equal(s.stage, 6);
  assert.equal(s.launches, 0);
  assert.equal(s.won, false);
  assert.ok(s.stock.rocket >= 1);
  assert.equal(Object.keys(s.buildings).length, 125);
  assert.deepEqual(new Set(Object.values(s.buildings).map((b) => b.type)), new Set(Object.keys(BUILDINGS)));
  assert.ok(power(s).total > power(s).used);
  assert.equal(advance(s), null);
  for (let i = 0; i < 30 * 90; i++) step(s, 1 / 30);
  const resumed = readSave(serialize(s));
  assert.equal(resumed.won, true);
  assert.equal(resumed.launches, 1);
  assert.ok(resumed.stock.rocket >= 1);
  assert.equal(readSave(demo).won, false);
});
