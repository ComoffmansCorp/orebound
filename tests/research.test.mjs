import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ITEMS,
  RECIPES,
  STAGES,
  advance,
  createGame,
  draw,
  fulfill,
  generation,
  isLocal,
  labRate,
  order,
  place,
  power,
  recipeTime,
  stageReward,
  step,
} from '../js/sim.js';
import { LANES, TECH, canLearn, learn, scienceGrant, validTech } from '../js/research.js';
import { readSave, serialize, construct, starterChip } from '../js/plans.js';
import { ores, starter } from '../js/world.js';

const ok = (result) => assert.equal(result, null);
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' expected near ' + b);
const run = (s, seconds) => {
  for (let i = 0; i < seconds * 30; i++) step(s, 1 / 30);
};
const all = Object.keys(TECH).sort((a, b) => TECH[a].stage - TECH[b].stage);
const nodes = all.filter((id) => TECH[id].stage <= 6);

function funded(initial = starter) {
  const s = createGame(ores, initial, 0);
  s.stage = 6;
  s.science = 20000;
  for (const id of Object.keys(ITEMS)) if (!isLocal(id)) s.stock[id] = 1000;
  return s;
}

test('four research lanes cover both chapters with reachable cross-lane dependencies', () => {
  assert.equal(LANES.length, 4);
  const cells = new Set();
  let crossings = 0;
  for (const t of Object.values(TECH)) {
    assert.ok(LANES[t.lane] && STAGES[t.stage]);
    const key = t.lane + ',' + t.stage;
    assert.ok(!cells.has(key));
    cells.add(key);
    assert.ok(t.name && t.desc && t.price > 0);
    if (t.stage === 0 || t.stage === 7) assert.deepEqual(t.need, []);
    else assert.ok(t.need.length >= 1 && t.need.length <= 2);
    for (const id of t.need) {
      assert.equal(TECH[id].stage, t.stage - 1);
      if (TECH[id].lane !== t.lane) crossings++;
    }
    for (const [id, count] of Object.entries(t.cost)) {
      assert.ok(count > 0 && RECIPES[id].stage < t.stage);
    }
  }
  assert.equal(nodes.length, 28);
  assert.equal(cells.size, 60);
  assert.ok(crossings >= 4);
});

test('a fresh game has two opening choices, a delivery grant and an early working laboratory', () => {
  const s = createGame(ores, starter);
  assert.equal(s.science, 6);
  assert.equal(nodes.filter((id) => !canLearn(s, id)).length, 4);
  ok(learn(s, 'journal'));
  ok(learn(s, 'carbide'));
  assert.equal(s.science, 0);
  assert.ok(learn(s, 'film'));
  assert.ok(learn(s, 'airflow'));
  run(s, 65);
  ok(advance(s));
  assert.equal(s.science, scienceGrant(0, s));
  assert.ok(s.science > scienceGrant(0));
  ok(learn(s, 'airflow'));
  ok(learn(s, 'rollers'));
  ok(construct(s, starterChip, 'chip'));
  run(s, 5);
  ok(place(s, 'lab', 0, -2));
  const before = s.science;
  run(s, 12);
  close(s.science - before, 3);
  ok(learn(s, 'bins'));
  assert.ok(learn(s, 'servos'));
  run(s, 32);
  ok(advance(s));
  ok(learn(s, 'servos'));
  assert.equal(s.upgrades.production, 1);
  assert.ok(validTech(s));
});

test('purchases gate both prerequisites and materials and never charge on rejection', () => {
  const s = funded();
  for (const id of ['carbide', 'airflow']) ok(learn(s, id));
  for (const invalid of ['airflow', 'servos', 'unknown', '__proto__', ['film']]) {
    const before = serialize(s);
    assert.ok(canLearn(s, invalid));
    assert.ok(learn(s, invalid));
    assert.equal(serialize(s), before);
  }
  for (const id of ['rollers', 'bins']) ok(learn(s, id));
  s.stock.chip = 0;
  const before = serialize(s);
  assert.ok(learn(s, 'servos'));
  assert.equal(serialize(s), before);
  s.stock.chip = 1;
  s.science = TECH.servos.price - 0.1;
  assert.ok(learn(s, 'servos'));
  s.science = TECH.servos.price;
  ok(learn(s, 'servos'));
  assert.equal(s.science, 0);
  assert.equal(s.stock.chip, 0);
});

test('all 28 first-chapter nodes debit their exact prices once and retain their effects through save/load', () => {
  const s = funded();
  for (const id of nodes) {
    const science = s.science;
    const stock = { ...s.stock };
    ok(learn(s, id));
    assert.equal(s.science, science - TECH[id].price);
    for (const item in stock) assert.equal(s.stock[item], stock[item] - (TECH[id].cost[item] || 0));
    assert.ok(learn(s, id));
    assert.ok(validTech(s));
  }
  assert.deepEqual(s.upgrades, { mining: 3, production: 3, energy: 3, belts: 3 });
  const loaded = readSave(serialize(s));
  assert.deepEqual(loaded, s);
  assert.equal(generation(loaded, { type: 'reactor' }), 216);
  assert.equal(draw(loaded, { type: 'miner' }), 2);
  assert.equal(draw(loaded, { type: 'processor' }), 3);
  assert.equal(draw(loaded, { type: 'loader' }), 1);
  assert.deepEqual(power(loaded), { used: 10, total: 56 });
  assert.equal(labRate(loaded), 1);
  for (const [id, factor] of Object.entries({ plate: 1.5, part100: 2, lens: 2, steel: 1, rocket: 3 })) {
    close(recipeTime(loaded, id), RECIPES[id].time / (1.9 * factor));
  }
  run(loaded, 60);
  assert.ok(loaded.delivered.plate >= 50 && loaded.delivered.wire >= 50);
});

test('the 32 industrial nodes preserve original effects, add equipment bonuses and survive reload', () => {
  const s = funded();
  for (const id of nodes) ok(learn(s, id));
  assert.ok(learn(s, 'kilns'));
  ok(advance(s));
  for (const id of all.filter((id) => TECH[id].stage >= 7)) {
    const node = TECH[id];
    s.stage = node.stage;
    const points = s.science;
    const stock = { ...s.stock };
    ok(learn(s, id));
    assert.ok(learn(s, id));
    assert.equal(s.science, points - node.price);
    for (const key in stock) assert.equal(s.stock[key], stock[key] - (node.cost[key] || 0));
    assert.ok(validTech(s));
  }
  const loaded = readSave(serialize(s));
  assert.deepEqual(loaded, s);
  assert.equal(Object.keys(loaded.tech).length, 60);
  assert.equal(generation(loaded, { type: 'reactor' }), 346);
  assert.equal(draw(loaded, { type: 'processor' }), 2);
  assert.equal(draw(loaded, { type: 'dock' }), 11);
  close(labRate(loaded), 1.6);
  for (const [id, factor] of Object.entries({ coke: 1.45, cell: 1.5, ark: 1.6, plate: 1.5 * 1.35 })) {
    close(recipeTime(loaded, id), RECIPES[id].time / (1.9 * factor));
  }
});

test('larger machine buffers, loaders and accelerated production change live throughput', () => {
  const tiles = [
    { type: 'reactor', x: -1, z: 0 },
    { type: 'loader', x: 0, z: 0, recipe: 'plate' },
    { type: 'assembler', x: 1, z: 0, recipe: 'gear' },
    { type: 'loader', x: 0, z: 1, recipe: 'wire' },
    { type: 'depot', x: 1, z: 1 },
    { type: 'loader', x: 0, z: 2, recipe: 'plate' },
    { type: 'cutter', x: 1, z: 2, recipe: 'part000' },
    { type: 'turner', x: 2, z: 2 },
    { type: 'painter', x: 3, z: 2, recipe: 'paint2' },
    { type: 'depot', x: 4, z: 2 },
    { type: 'lab', x: 0, z: -1 },
  ];
  const low = funded(tiles),
    high = funded(tiles);
  for (const id of nodes) ok(learn(high, id));
  for (const s of [low, high]) {
    const before = s.science;
    run(s, 12);
    close(s.science - before, labRate(s) * 12);
  }
  assert.equal(low.buildings['1,0'].input.plate, 4);
  assert.equal(high.buildings['1,0'].input.plate, 8);
  assert.ok(high.delivered.wire > low.delivered.wire * 3);
  assert.ok(high.delivered.part012 > low.delivered.part012 * 3);
});

test('order efficiency and orbital rewards affect actual deliveries without creating free rockets', () => {
  const s = funded();
  const original = order(s);
  for (const id of nodes) ok(learn(s, id));
  const current = order(s);
  assert.equal(current.count, 6);
  assert.equal(current.reward.plate, original.reward.plate * 1.5);
  const before = { ...s.stock },
    points = s.science;
  ok(fulfill(s));
  assert.equal(s.stock[current.item], before[current.item] - current.count);
  assert.equal(s.stock.plate, before.plate + current.reward.plate);
  assert.equal(s.science, points + current.science);
  const payout = stageReward(s);
  assert.deepEqual(payout, { plate: 240, wire: 120, chip: 24, core: 1, engine: 1 });
  const previous = { ...s.stock },
    grant = scienceGrant(s.stage, s);
  s.stock.rocket = 1;
  ok(advance(s));
  for (const [item, n] of Object.entries(payout)) assert.equal(s.stock[item], previous[item] + n);
  assert.equal(s.science, points + current.science + grant);
  assert.equal(s.stock.rocket, 0);
  assert.equal(s.stage, 7);
  assert.equal(s.won, false);
  assert.ok(advance(s));
  assert.equal(s.launches, 1);
});

test('save imports reject broken research chains and accept pre-tree upgrade levels', () => {
  const base = createGame(ores, starter);
  for (const tech of [null, [], { invalid: true }, { journal: 1 }, { airflow: true }, { film: true }]) {
    const s = { ...base, tech };
    assert.equal(validTech(s), false);
    assert.throws(() => readSave(serialize(s)));
  }
  const old = funded();
  delete old.tech;
  old.upgrades.energy = 3;
  const restored = readSave(serialize(old));
  assert.deepEqual(restored.tech, {});
  const before = restored.science;
  ok(learn(restored, 'film'));
  assert.equal(restored.science, before);
  assert.equal(restored.upgrades.energy, 3);
  assert.ok(validTech(restored));
});
