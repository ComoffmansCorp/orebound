import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDINGS,
  ITEMS,
  RAW_STAGE,
  RECIPES,
  STAGES,
  advance,
  availableRecipes,
  canPlace,
  createGame,
  flowCount,
  isFluid,
  isLocal,
  meetsStage,
  place,
  power,
  remove,
  setRecipe,
  status,
  step,
  togglePause,
  validFlow,
} from '../js/sim.js';
import { demo } from '../js/demo.js';
import { construct, costOf, design, orient, readSave, serialize } from '../js/plans.js';
import { ores, obstruction } from '../js/world.js';

const tile = (type, x, z, dir = 0, recipe) => ({ type, x, z, dir, recipe });
const get = (s, x, z = 0) => s.buildings[x + ',' + z];
const ok = (err) => assert.equal(err, null);
function run(s, ticks) {
  for (let i = 0; i < ticks; i++) step(s, 1 / 30);
}
function until(s, condition, seconds = 100) {
  for (let i = 0; i < seconds * 30 && !condition(); i++) step(s, 1 / 30);
  assert.ok(condition(), 'Timed out at ' + s.t);
}
function sandbox(map, ...tiles) {
  const s = createGame(map, [tile('reactor', 9, 9), ...tiles], 0);
  s.stage = 14;
  return s;
}

test('every industrial ingredient has a physical source, a recipe and an attainable stage', () => {
  assert.equal(STAGES.length, 15);
  const inputs = new Set(['iron', 'copper', 'quartz', ...Object.keys(RAW_STAGE)]);
  for (const id of inputs) {
    const locations = Object.entries(ores).filter(
      ([k, item]) => item === id && !obstruction(...k.split(',').map(Number))
    );
    assert.ok(locations.length >= 5, id);
  }
  for (const [id, r] of Object.entries(RECIPES)) {
    assert.ok(r.stage >= BUILDINGS[r.building].stage);
    assert.ok(Object.keys(r.input).length <= 3);
    for (const part of Object.keys(r.input)) {
      assert.ok(inputs.has(part) || RECIPES[part]?.stage <= r.stage, part + ' for ' + id);
      assert.ok((RAW_STAGE[part] ?? 0) <= r.stage);
    }
  }
  for (const def of Object.values(BUILDINGS).filter((b) => b.stage >= 7)) {
    for (const id in def.cost) assert.ok(RECIPES[id].stage < def.stage);
  }
  for (let i = 7; i < STAGES.length; i++) {
    const stage = STAGES[i];
    assert.ok(Object.keys(stage.need).length >= 2 && Object.keys(stage.need).length <= 3);
    assert.ok(Object.keys(stage.flow).length > 0);
    for (const [id, n] of Object.entries(stage.flow)) {
      assert.ok(stage.need[id] >= n && RECIPES[id].stage <= i);
    }
  }
});

test('local solids and fluids unlock on the right deposits and never enter a loader', () => {
  for (const [id, stage] of Object.entries(RAW_STAGE)) {
    const s = sandbox({ '0,0': id });
    s.stock.gear = 1;
    const type = isFluid(id) ? 'pump' : 'miner';
    s.stage = stage - 1;
    assert.ok(canPlace(s, type, 0, 0));
    s.stage = stage;
    ok(canPlace(s, type, 0, 0));
    assert.ok(canPlace(s, type === 'pump' ? 'miner' : 'pump', 0, 0));
    assert.ok(!availableRecipes(s, { type: 'loader' }).includes(id));
    assert.equal(availableRecipes(s, { type: 'sorter' }).includes(id), !isFluid(id));
    assert.ok(isLocal(id));
  }
  assert.equal(isLocal('coke'), false);
  assert.equal(isFluid('fuel'), false);
});

test('pipes turn, reject solids and avoid warehouse credit on dismantling', () => {
  const s = sandbox(
    { '0,0': 'water', '2,0': 'bauxite' },
    tile('pump', 0, 0),
    tile('pipe', 1, 0),
    tile('pipe', 1, 1),
    tile('miner', 2, 0, 1),
    tile('kiln', 2, 1, 0, 'alumina'),
    tile('depot', 3, 1)
  );
  ok(place(s, 'pipe', 1, 0, 1));
  run(s, 30 * 20);
  assert.ok(s.delivered.alumina >= 4);
  assert.equal(flowCount(s, 'alumina'), s.delivered.alumina);
  ok(setRecipe(s, 2, 1, 'coke'));
  run(s, 30 * 8);
  for (const b of Object.values(s.buildings)) ok(remove(s, b.x, b.z));
  assert.equal(s.stock.water, 0);
  assert.equal(s.stock.bauxite, 0);
  assert.equal(s.delivered.water, 0);
  assert.equal(s.delivered.bauxite, 0);
});

test('pumped fluid cannot use a solid route, and raw stock cannot bypass a factory', () => {
  for (const [id, dest] of [
    ['coal', 'pipe'],
    ['coal', 'hub'],
    ['coal', 'depot'],
    ['oil', 'depot'],
    ['water', 'hub'],
    ['oil', 'belt'],
    ['oil', 'bridge'],
    ['water', 'splitter'],
    ['water', 'sorter'],
    ['water', 'tunnel'],
  ]) {
    const s = sandbox(
      { '0,0': id },
      tile(isFluid(id) ? 'pump' : 'miner', 0, 0),
      tile(dest, 1, 0),
      tile('depot', 2, 0)
    );
    run(s, 30 * 8);
    assert.equal(get(s, 0).output[id], 1, id + ' into ' + dest);
    assert.equal(s.stock[id], 0);
    assert.ok(status(s, get(s, 0)));
  }
});

test('delivery provenance survives every logistics device and expires after exactly 60 seconds', () => {
  const s = sandbox(
    { '-1,0': 'coal' },
    tile('miner', -1, 0),
    tile('kiln', 0, 0),
    tile('belt', 1, 0),
    tile('bridge', 2, 0),
    tile('sorter', 3, 0, 0, 'coke'),
    tile('splitter', 4, 0),
    tile('tunnel', 5, 0),
    tile('tunnel', 10, 0),
    tile('depot', 11, 0)
  );
  until(s, () => s.crafted.coke > 0);
  assert.equal(flowCount(s, 'coke'), 0);
  ok(togglePause(s, 0, 0));
  until(s, () => s.stock.coke === 1);
  assert.equal(flowCount(s, 'coke'), 1);
  ok(remove(s, 0, 0));
  ok(place(s, 'loader', 0, 0));
  ok(setRecipe(s, 0, 0, 'coke'));
  run(s, 1799);
  assert.ok(s.delivered.coke > 5);
  assert.equal(flowCount(s, 'coke'), 1);
  run(s, 1);
  assert.equal(flowCount(s, 'coke'), 0);
  assert.ok(validFlow(s));
});

test('recovering blocked or moving goods cannot earn a production quota', () => {
  const s = sandbox({ '-1,0': 'coal' }, tile('miner', -1, 0), tile('kiln', 0, 0), tile('belt', 1, 0));
  run(s, 30 * 12);
  assert.equal(s.crafted.coke, 2);
  ok(remove(s, 1, 0));
  ok(setRecipe(s, 0, 0, 'alumina'));
  assert.equal(s.stock.coke, 2);
  assert.equal(flowCount(s, 'coke'), 0);
  assert.equal(s.stock.coal, 0);
});

test('a full warehouse cannot replace live production, and invalid histories fail validation', () => {
  const s = sandbox({});
  for (const id of Object.keys(ITEMS)) if (!isLocal(id)) s.stock[id] = 1000;
  for (let stage = 7; stage < 15; stage++) {
    s.stage = stage;
    const before = serialize(s);
    assert.equal(meetsStage(s), false);
    assert.ok(advance(s));
    assert.equal(serialize(s), before);
  }
  s.delivered.coke = 1;
  for (const flow of [
    null,
    [],
    { coke: [[1, 1]] },
    { coke: [[0, 2]] },
    { coke: [[0, -1]] },
    {
      coke: [
        [0, 1],
        [0, 1],
      ],
    },
    { coal: [[0, 1]] },
    { invalid: [[0, 1]] },
  ]) {
    assert.equal(validFlow({ ...s, flow }), false);
  }
});

test('playable demo clears the first industrial milestone on real deposits with three parallel lines', () => {
  let s = readSave(demo);
  ok(advance(s));
  assert.equal(s.stage, 7);
  assert.equal(s.launches, 1);
  assert.equal(s.won, false);
  const build = (blocks) => {
    const cost = costOf(blocks);
    until(s, () => Object.entries(cost).every(([id, n]) => s.stock[id] >= n), 600);
    ok(construct(s, blocks, 'custom'));
  };
  // Coal belt bank on the west edge of the ochre quarries.
  for (const z of [-30, -29, -28]) {
    build([tile('miner', -34, z), tile('belt', -33, z), tile('kiln', -32, z), tile('depot', -31, z)]);
  }
  // Pumps and bauxite drills enter opposite faces of the same kiln.
  build([
    tile('miner', -26, -34),
    tile('kiln', -25, -34, 3, 'alumina'),
    tile('depot', -25, -35),
    tile('pump', -21, -32, 3),
    tile('pipe', -21, -33, 3),
    ...[-21, -22, -23, -24].map((x) => tile('pipe', x, -34, 2)),
  ]);
  build([
    tile('miner', -26, -33),
    tile('kiln', -25, -33, 1, 'alumina'),
    tile('depot', -25, -32),
    tile('pump', -23, -32, 3),
    tile('pipe', -23, -33, 2),
    tile('pipe', -24, -33, 2),
  ]);
  build([
    tile('miner', -26, -32, 1),
    tile('belt', -26, -31),
    tile('kiln', -25, -31, 1, 'alumina'),
    tile('depot', -25, -30),
    tile('pump', -24, -31, 2),
  ]);
  for (const [x, z] of [
    [-28, -27],
    [-24, -24],
    [-28, -24],
  ]) {
    build(orient(design('aluminum', s.stage), x, z, 0));
  }
  assert.ok(power(s).total >= power(s).used);
  until(s, () => flowCount(s, 'aluminum') >= 10 && get(s, -21, -33).lanes.length);
  const restored = readSave(serialize(s));
  assert.deepEqual(restored, s);
  s = restored;
  until(s, () => meetsStage(s), 600);
  assert.ok(flowCount(s, 'aluminum') >= STAGES[7].flow.aluminum);
  assert.ok(flowCount(s, 'coke') >= STAGES[7].flow.coke);
  ok(advance(s));
  assert.equal(s.stage, 8);
  assert.equal(s.launches, 1);
  assert.equal(s.won, false);
});
