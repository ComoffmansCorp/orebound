import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STAGES,
  advance,
  canPlace,
  craft,
  createGame,
  depositStage,
  flowCount,
  meetsStage,
  stageCount,
  step,
  withdrawStage,
} from '../js/sim.js';
import { demo } from '../js/demo.js';
import { readSave, serialize } from '../js/plans.js';
import { ores, starter } from '../js/world.js';

const ok = (err) => assert.equal(err, null);
function run(s, seconds) {
  for (let i = 0; i < seconds * 30; i++) step(s, 1 / 30);
}
function rejected(s, action) {
  const before = structuredClone(s);
  assert.equal(typeof action(s), 'string');
  assert.deepEqual(s, before);
}

test('one-item and bulk pledges reserve up to the exact target and refund once', () => {
  const s = createGame(ores, starter);
  const initial = structuredClone(s);
  rejected(s, withdrawStage);
  for (const id of ['iron', 'chip', 'part000', 'missing', '__proto__', 'constructor', null, ['plate']])
    rejected(s, (state) => depositStage(state, id));
  ok(depositStage(s, 'plate'));
  assert.deepEqual(s.pledged, { plate: 60 });
  assert.equal(s.stock.plate, 0);
  assert.equal(s.stock.wire, 24);
  assert.equal(stageCount(s, 'plate'), 60);
  rejected(s, (state) => depositStage(state, 'plate'));
  ok(depositStage(s));
  assert.deepEqual(s.pledged, { plate: 60, wire: 24 });
  assert.equal(meetsStage(s), false);
  rejected(s, depositStage);
  rejected(s, advance);
  ok(withdrawStage(s));
  assert.deepEqual(s, initial);
  rejected(s, withdrawStage);

  s.stock.plate = 120;
  s.stock.wire = 75;
  ok(depositStage(s));
  assert.deepEqual(s.pledged, STAGES[0].need);
  assert.equal(s.stock.plate, 30);
  assert.equal(s.stock.wire, 21);
  assert.equal(stageCount(s, 'wire'), 75);
  rejected(s, depositStage);
  assert.equal(meetsStage(s), true);
  ok(advance(s));
  assert.equal(s.stock.plate, 30 + STAGES[0].reward.plate);
  assert.equal(s.stock.wire, 21 + STAGES[0].reward.wire);
  assert.equal(s.pledged, undefined);
  rejected(s, withdrawStage);
});

test('a running factory can save, resume and finish a partial delivery at the original cost', () => {
  const factory = createGame(ores, starter);
  const control = structuredClone(factory);
  ok(depositStage(factory, 'wire'));
  run(factory, 20);
  ok(depositStage(factory));
  assert.ok(factory.pledged.wire > 24 && factory.pledged.wire < 54);
  const resumed = readSave(serialize(factory));
  assert.deepEqual(resumed, factory);
  run(resumed, 50);
  run(control, 70);
  assert.ok(resumed.stock.wire < STAGES[0].need.wire);
  assert.ok(meetsStage(resumed));
  ok(advance(resumed));
  ok(advance(control));
  assert.deepEqual(resumed, control);
});

test('reserved stock is unavailable for construction or loaders and still counts against hand crafting limits', () => {
  const start = createGame();
  ok(depositStage(start));
  assert.ok(canPlace(start, 'belt', 0, 0));
  assert.ok(craft(start, 'plate'));
  assert.ok(craft(start, 'wire'));
  ok(withdrawStage(start));
  ok(canPlace(start, 'belt', 0, 0));

  const s = createGame({}, [
    { type: 'solar', x: 0, z: 1 },
    { type: 'loader', x: 0, z: 0, recipe: 'plate' },
    { type: 'assembler', x: 1, z: 0, recipe: 'chip' },
  ]);
  s.stage = 1;
  s.stock.plate = 18;
  ok(depositStage(s, 'plate'));
  run(s, 4);
  assert.deepEqual(s.buildings['1,0'].input, {});
  assert.equal(stageCount(s, 'plate'), 18);
  ok(craft(s, 'plate'));
  ok(craft(s, 'plate'));
  assert.ok(craft(s, 'plate'));
  ok(depositStage(s));
  assert.equal(s.pledged.plate, 20);
  ok(withdrawStage(s));
  run(s, 4);
  assert.ok(s.buildings['1,0'].input.plate > 0);
  assert.ok(s.stock.plate < 20);
});

test('reserving and recalling deliveries never credits or preserves a rolling throughput quota', () => {
  const s = readSave(demo);
  ok(depositStage(s, 'rocket'));
  ok(advance(s));
  assert.equal(s.launches, 1);
  assert.equal(s.stage, 7);
  assert.equal(s.pledged, undefined);
  const { need, flow } = STAGES[7];
  Object.assign(s.stock, need);
  ok(depositStage(s));
  ok(withdrawStage(s));
  ok(depositStage(s));
  for (const id in flow) assert.equal(flowCount(s, id), 0);
  rejected(s, advance);
  assert.ok(!meetsStage(s));

  for (const [id, n] of Object.entries(flow)) {
    s.flow[id] = [[Math.round(30 * s.t), n]];
    s.delivered[id] += n;
  }
  assert.ok(meetsStage(s));
  const resumed = readSave(serialize(s));
  ok(advance(resumed));
  assert.equal(resumed.stage, 8);
  assert.equal(resumed.pledged, undefined);
  s.t += 60;
  assert.ok(!meetsStage(s));
  rejected(s, advance);
  assert.deepEqual(s.pledged, need);
  ok(withdrawStage(s));
  for (const id in need) assert.equal(s.stock[id], need[id]);
});

test('imports accept optional tracking and pledges only for unlocked technologies and current cargo', () => {
  const s = createGame(ores, starter);
  const restore = (overrides) => readSave(serialize({ ...s, ...overrides }));
  assert.deepEqual(restore({}), s);
  const valid = { tracked: 'carbide', pledged: { plate: 2, wire: 54 } };
  assert.deepEqual(restore(valid), { ...s, ...valid });
  for (const tracked of [null, 1, {}, ['carbide'], 'missing', 'constructor', '__proto__', 'airflow'])
    assert.throws(() => restore({ tracked }));
  for (const pledged of [
    null,
    [],
    'plate',
    false,
    1,
    { chip: 1 },
    { unknown: 1 },
    { plate: 0 },
    { plate: 1.5 },
    { wire: -1 },
    { wire: '1' },
    { plate: 91 },
    { plate: 2, wire: 55 },
    { ['__proto__']: 1 },
  ])
    assert.throws(() => restore({ pledged }));
  assert.throws(() =>
    restore({ stock: { ...s.stock, wire: Number.MAX_SAFE_INTEGER }, pledged: { wire: 1 } })
  );
});
