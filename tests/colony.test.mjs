import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colony, colonyBonus, supplyColony } from '../js/colony.js';
import { createGame, flowCount, isLocal, RECIPES, recipeTime, step } from '../js/sim.js';
import { readSave, serialize } from '../js/plans.js';
import { ores } from '../js/world.js';

const tile = (type, x, z, dir = 0, recipe) => ({ type, x, z, dir, recipe });
function run(s, seconds) {
  for (let i = 0; i < seconds * 30; i++) step(s, 1 / 30);
}
function completed() {
  return Object.assign(createGame(ores, [tile('hub', 0, -1)], 0), { won: true, stage: 14, launches: 2 });
}
function prepare(s) {
  const { need, flow, science } = colony(s);
  Object.assign(s.stock, need);
  s.science = science + 0.25;
  for (const [id, n] of Object.entries(flow)) {
    s.flow[id] = [[Math.round(30 * s.t), n]];
    s.delivered[id] += n;
  }
}

test('expeditions require victory, stock, science and both live streams before any payment', () => {
  const s = completed();
  prepare(s);
  const { need, flow } = colony(s);
  const reject = (candidate) => {
    const before = structuredClone(candidate);
    assert.ok(supplyColony(candidate));
    assert.deepEqual(candidate, before);
  };
  reject({ ...s, won: false });
  reject({ ...s, science: s.science - 1 });
  for (const id in need) reject({ ...s, stock: { ...s.stock, [id]: need[id] - 1 } });
  for (const id in flow) reject({ ...s, flow: { ...s.flow, [id]: [[0, flow[id] - 1]] } });
  reject({ ...s, t: 60 });
  s.t = 60 - 1 / 30;
  assert.equal(supplyColony(s), null);
  assert.equal(s.settlements, 1);
  assert.equal(s.science, 0.25);
  for (const id in need) assert.equal(s.stock[id], 0);
  assert.ok(s.won && s.stage === 14 && s.launches === 2);
});

test('six distinct expeditions become more demanding in the next sector and persist after loading', () => {
  let s = readSave(serialize(completed()));
  const first = [],
    products = new Set();
  for (let n = 0; n < 12; n++) {
    const task = colony(s);
    assert.equal(task.index, n % 6);
    assert.equal(task.sector, n < 6 ? 1 : 2);
    if (n < 6) {
      first.push(task);
      assert.equal(Object.keys(task.flow).length, 2);
      for (const [id, count] of Object.entries(task.need)) {
        assert.ok(RECIPES[id] && !isLocal(id) && !id.startsWith('part'));
        assert.ok(!products.has(id));
        products.add(id);
        assert.ok(Number.isInteger(count) && count > 0);
      }
      for (const [id, rate] of Object.entries(task.flow)) {
        assert.ok(Number.isInteger(rate) && rate > 0 && rate <= task.need[id]);
      }
    } else {
      const base = first[task.index];
      assert.equal(task.name, base.name);
      assert.ok(task.science > base.science);
      for (const kind of ['need', 'flow'])
        for (const id in base[kind]) assert.ok(task[kind][id] > base[kind][id]);
    }
    prepare(s);
    assert.equal(supplyColony(s), null);
    s = readSave(serialize(s));
    assert.equal(s.settlements, n + 1);
  }
  assert.equal(colony(s).sector, 3);
  assert.equal(new Set(first.map((task) => task.name)).size, 6);
  assert.throws(() => readSave(serialize({ ...s, won: false })));
  for (const settlements of [-1, 0.5, '1']) assert.throws(() => readSave(serialize({ ...s, settlements })));
});

test('the first colony accepts newly produced goods, never recirculated warehouse stock', () => {
  const map = {};
  const lines = [];
  for (let i = 0; i < 10; i++) {
    const z = i * 3;
    map['4,' + z] = 'sulfur';
    map['5,' + (z - 1)] = 'water';
    lines.push(
      tile('loader', -1, z, 0, 'alloy'),
      tile('loader', 0, z - 1, 1, 'gear'),
      tile('loader', 0, z + 1, 3, 'rubber'),
      tile('matrix', 0, z, 0, 'servo'),
      tile('depot', 1, z),
      tile('miner', 4, z),
      tile('pump', 5, z - 1, 1),
      tile('chemical', 5, z, 0, 'acid'),
      tile('depot', 6, z),
      tile('reactor', 7, z)
    );
  }
  const s = createGame(map, lines);
  Object.assign(s, { won: true, stage: 14, launches: 2, science: 60 });
  Object.assign(s.stock, { alloy: 500, gear: 1000, rubber: 720 });
  run(s, 100);
  const { flow } = colony(s);
  for (const id in flow) assert.ok(flowCount(s, id) >= flow[id], id);
  assert.equal(supplyColony(s), null);

  const loop = createGame({}, [
    tile('reactor', 0, 0),
    tile('loader', 0, 1, 0, 'servo'),
    tile('depot', 1, 1),
    tile('loader', 0, 2, 0, 'acid'),
    tile('depot', 1, 2),
  ]);
  Object.assign(loop, { won: true, stage: 14, launches: 2, science: 60 });
  Object.assign(loop.stock, colony(loop).need);
  run(loop, 80);
  assert.equal(flowCount(loop, 'servo'), 0);
  assert.equal(flowCount(loop, 'acid'), 0);
  assert.ok(supplyColony(loop));
});

test('settlements accelerate both nominal recipe times and real assembly with a bounded bonus', () => {
  function factory() {
    const s = createGame({}, [
      tile('reactor', 0, 1),
      tile('loader', 0, 0, 0, 'plate'),
      tile('assembler', 1, 0, 0, 'gear'),
      tile('depot', 2, 0),
    ]);
    Object.assign(s, { won: true, stage: 14, launches: 2 });
    s.stock.plate = 500;
    s.upgrades.belts = 3;
    return s;
  }
  const before = factory(),
    after = factory();
  after.settlements = 40;
  assert.equal(colonyBonus(before), 0);
  assert.equal(colonyBonus({ settlements: 1 }), 2.4);
  assert.equal(colonyBonus(after), 50);
  assert.ok(colonyBonus({ settlements: 1e9 }) <= 100);
  assert.equal(recipeTime(after, 'gear'), recipeTime(before, 'gear') / 1.5);
  run(before, 60);
  run(after, 60);
  assert.ok(after.delivered.gear > before.delivered.gear * 1.4);
});
