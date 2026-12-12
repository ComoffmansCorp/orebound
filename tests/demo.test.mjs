import test from 'node:test';
import assert from 'node:assert/strict';
import { demo } from '../js/demo.js';
import { readSave, serialize } from '../js/plans.js';
import { advance, BUILDINGS, power, step } from '../js/sim.js';
import { INDUSTRY_ITEMS } from '../js/industry.js';

test('third slot showcase loads independently and launches into the archipelago', () => {
  const s = readSave(demo);
  assert.equal(s.stage, 6);
  assert.equal(s.launches, 0);
  assert.equal(s.won, false);
  assert.ok(s.stock.rocket >= 1);
  assert.equal(Object.keys(s.buildings).length, 125);
  const orbital = Object.keys(BUILDINGS).filter((id) => BUILDINGS[id].stage <= 6);
  assert.deepEqual(new Set(Object.values(s.buildings).map((b) => b.type)), new Set(orbital));
  assert.ok(power(s).total > power(s).used);
  assert.equal(advance(s), null);
  for (let i = 0; i < 30 * 90; i++) step(s, 1 / 30);
  const resumed = readSave(serialize(s));
  assert.equal(resumed.won, false);
  assert.equal(resumed.stage, 7);
  assert.equal(resumed.launches, 1);
  assert.ok(resumed.stock.rocket >= 1);
  assert.equal(readSave(demo).won, false);
  assert.equal(readSave(demo).stage, 6);
});

test('a completed first-edition save migrates once without replaying rewards or losing cargo', () => {
  const old = JSON.parse(demo);
  const original = old.game;
  delete original.flow;
  original.stage = 6;
  original.won = true;
  original.launches = 3;
  for (const counts of [original.stock, original.delivered, original.crafted]) {
    for (const id of Object.keys(INDUSTRY_ITEMS)) delete counts[id];
  }
  const migrated = readSave(JSON.stringify(old));
  assert.equal(migrated.stage, 7);
  assert.equal(migrated.won, false);
  assert.equal(migrated.launches, 3);
  assert.deepEqual(migrated.flow, {});
  assert.deepEqual(migrated.buildings, original.buildings);
  assert.equal(migrated.science, original.science);
  for (const name of ['stock', 'delivered', 'crafted']) {
    for (const [id, n] of Object.entries(original[name])) assert.equal(migrated[name][id], n);
    for (const id of Object.keys(INDUSTRY_ITEMS)) assert.equal(migrated[name][id], 0);
  }
  assert.deepEqual(readSave(serialize(migrated)), migrated);
});
