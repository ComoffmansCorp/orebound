import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DIR,
  ITEMS,
  PARTS,
  RECIPES,
  STAGES,
  advance,
  createGame,
  fulfill,
  isLocal,
  isFluid,
  meetsStage,
  order,
  remove,
  research,
  step,
} from '../js/sim.js';
import {
  check,
  construct,
  costOf,
  design,
  key,
  oreFor,
  orient,
  readSave,
  serialize,
  starterChip,
} from '../js/plans.js';
import { cells, obstruction, ores, starter } from '../js/world.js';

const start = () => createGame(ores, starter);
const ticks = (s, n) => {
  for (let i = 0; i < n; i++) step(s, 1 / 30);
};
const ok = (result) => assert.equal(result, null);
const at = (s, tile) => s.buildings[key(tile)];

function until(s, condition, maxSeconds = 120) {
  for (let i = 0; i < maxSeconds * 30 && !condition(); i++) step(s, 1 / 30);
  assert.ok(condition(), 'Condition not reached by ' + s.t.toFixed(2) + ' s');
}

function roundTrip(s) {
  const raw = serialize(s);
  assert.equal('ores' in JSON.parse(raw).game, false);
  const loaded = readSave(raw);
  assert.deepEqual(loaded, s);
  assert.notEqual(loaded.ores, ores);
  return loaded;
}

function secondStage() {
  const s = start();
  until(s, () => Object.entries(STAGES[0].need).every(([id, n]) => s.stock[id] >= n));
  ok(advance(s));
  return s;
}

test('starter chip shortcut builds once and a mid-cycle save resumes in lockstep', () => {
  const s = secondStage();
  const initial = { ...s.stock };
  assert.deepEqual(costOf(starterChip), { plate: 14, wire: 5 });
  ok(construct(s, starterChip, 'chip'));
  assert.equal(s.stock.plate, initial.plate - 14);
  assert.equal(s.stock.wire, initial.wire - 5);
  const after = serialize(s);
  assert.ok(construct(s, starterChip, 'chip'));
  assert.equal(serialize(s), after);
  const assembler = at(s, starterChip[0]);
  until(s, () => assembler.job === 'chip' && assembler.progress > 0.3);
  assert.ok(Object.values(s.buildings).some((b) => b.lanes?.length));
  const restored = roundTrip(s);
  ticks(s, 30 * 33);
  ticks(restored, 30 * 33);
  assert.deepEqual(restored, s);
  assert.ok(restored.delivered.chip >= 12);
  ok(advance(restored));
  assert.equal(restored.stage, 2);
});

test('blueprint rejection is atomic on missing aggregate funds, occupied land and wrong ore', () => {
  const s = secondStage();
  // Every individual machine is affordable; the full blueprint is not.
  s.stock.plate = 13;
  for (const [plan, blocks] of [
    ['chip', starterChip],
    ['chip', orient(design('chip', 1), 0, -1, 0)],
    ['wire', orient(design('wire', 1), -1, 5, 0)],
    ['chip', orient(design('chip', 1), 80, 80, 0)],
  ]) {
    const snapshot = serialize(s);
    const error = check(s, blocks, plan);
    assert.ok(error);
    assert.equal(construct(s, blocks, plan), error);
    assert.equal(serialize(s), snapshot);
  }
});

test('a locked recipe cannot silently charge for an assembler with the default recipe', () => {
  const s = secondStage();
  const locked = orient(design('gear', 1), -1, -1, 0);
  const overlap = [...starterChip, starterChip[0]];
  const wrongLoader = starterChip.map((b) => (b.type === 'loader' ? { ...b, recipe: 'engine' } : b));
  for (const [plan, blocks] of [
    ['gear', locked],
    ['chip', locked],
    ['chip', overlap],
    ['chip', wrongLoader],
  ]) {
    const snapshot = serialize(s);
    assert.ok(check(s, blocks, plan));
    assert.ok(construct(s, blocks, plan));
    assert.equal(serialize(s), snapshot);
  }
});

// Find open ground on the real island without relying on blueprint validation.
const locations = [...cells]
  .map((k) => k.split(',').map(Number))
  .sort(([x, z], [a, b]) => Math.hypot(x, z) - Math.hypot(a, b));
function fit(s, id, d) {
  const template = design(id, s.stage);
  // Industrial templates deliberately leave spaces for a physical extractor
  // instead of using a loader. In this isolated rotation test reserve those
  // spaces too. The campaign test routes the actual deposits.
  const raw = Object.keys(RECIPES[id]?.input || {}).filter(isLocal);
  const feeds = raw.map((item, index) => ({
    type: isFluid(item) ? 'pump' : 'miner',
    x: index === 0 ? -1 : 0,
    z: index === 0 ? 0 : -1,
    dir: index === 0 ? 0 : 1,
    item,
  }));
  for (const [x, z] of locations) {
    if (oreFor[id] && ores[x + ',' + z] !== oreFor[id]) continue;
    const tiles = orient([...template, ...feeds], x, z, d);
    if (tiles.every((b) => !at(s, b) && !obstruction(b.x, b.z))) return tiles;
  }
  assert.fail('No open space for ' + id + ' facing ' + d);
}

test('all blueprints produce the intended item in all four map orientations', () => {
  // Isolate generated lines from starter deliveries, with materials for each
  // late-game recipe. The campaign test covers earning those materials.
  const initial = starter.filter((b) => ['hub', 'solar'].includes(b.type));
  const ids = new Set([...Object.keys(RECIPES), ...Object.keys(PARTS)]);
  for (const id of ids)
    for (let dir = 0; dir < DIR.length; dir++) {
      const s = createGame(ores, initial, 0);
      s.stage = STAGES.length - 1;
      for (const item of Object.keys(ITEMS)) if (!PARTS[item] && !isLocal(item)) s.stock[item] = 50;
      const tiles = fit(s, id, dir);
      for (const t of tiles) if (t.item) s.ores[key(t)] = t.item;
      assert.equal(new Set(tiles.map(key)).size, tiles.length);
      assert.equal(tiles.filter((b) => b.type === 'depot').length, 1);
      const stock = { ...s.stock };
      const cost = costOf(tiles);
      ok(construct(s, tiles, id));
      for (const b of tiles) {
        assert.equal(at(s, b).dir, b.dir);
        if (b.recipe) assert.equal(at(s, b).recipe, b.recipe);
      }
      for (const item of Object.keys(ITEMS)) {
        assert.equal(s.stock[item], stock[item] - (cost[item] || 0));
      }
      until(s, () => s.delivered[id] > 0, 30);
      assert.equal(s.delivered[id], 1, id + ' facing ' + dir);
      assert.equal(s.stock[id], stock[id] - (cost[id] || 0) + 1);
    }
});

test('orders work before depots, with mid-job saves for cutters, turners and painters', () => {
  let s = secondStage();
  const savedWhileBusy = new Set();
  for (let i = 0; i < 5; i++) {
    const { item, count } = order(s);
    const template = design(item, s.stage);
    assert.ok(!template.some((t) => t.type === 'depot'));
    // Turn the full line south and face its last machine into the base.
    const blocks = orient(template, 0, -2 - template.at(-1).x, 1);
    ok(construct(s, blocks, item));
    for (const b of blocks) {
      if (b.type === 'loader' || savedWhileBusy.has(b.type)) continue;
      until(s, () => at(s, b).job && at(s, b).progress > 0.2);
      const restored = roundTrip(s);
      ticks(s, 20);
      ticks(restored, 20);
      assert.deepEqual(restored, s);
      s = restored;
      savedWhileBusy.add(b.type);
    }
    until(s, () => s.stock[item] >= count);
    ok(fulfill(s));
    for (const b of blocks) ok(remove(s, b.x, b.z));
    s = roundTrip(s);
  }
  assert.deepEqual(savedWhileBusy, new Set(['cutter', 'turner', 'painter']));
  assert.equal(s.stage, 1);
  assert.equal(s.orders, 5);
  assert.ok(s.science > 0);
});

test('iron, copper and quartz veins stay infinite across two simulated hours and reload', () => {
  let s = secondStage();
  ok(construct(s, starterChip, 'chip'));
  until(s, () => s.stock.chip >= STAGES[s.stage].need.chip);
  ok(advance(s));
  for (const b of starterChip) ok(remove(s, b.x, b.z));
  ok(construct(s, fit(s, 'glass', 0), 'glass'));
  const originalOres = { ...s.ores };
  for (let hour = 1; hour <= 2; hour++) {
    const before = { ...s.delivered };
    ticks(s, 3600 * 30);
    for (const id of ['plate', 'wire', 'glass']) {
      assert.ok(s.delivered[id] - before[id] >= 1795, id + ', hour ' + hour);
    }
    assert.deepEqual(s.ores, originalOres);
    assert.deepEqual(ores, originalOres);
    s = roundTrip(s);
  }
});

test('the first launch retains upgrades, two crossing loads and splitter priority', () => {
  const s = start();
  s.stage = 6;
  s.stock.rocket = 1;
  s.science = 20;
  ok(advance(s));
  ok(research(s, 'belts'));
  ok(research(s, 'energy'));
  const tiles = [
    { type: 'loader', x: 0, z: -3, dir: 0, recipe: 'plate' },
    { type: 'loader', x: 1, z: -4, dir: 1, recipe: 'wire' },
    { type: 'bridge', x: 1, z: -3, dir: 0 },
    { type: 'depot', x: 1, z: -2, dir: 0 },
    { type: 'splitter', x: 2, z: -3, dir: 0 },
    { type: 'depot', x: 3, z: -3, dir: 0 },
    { type: 'depot', x: 2, z: -2, dir: 0 },
  ];
  for (const b of tiles) ok(construct(s, [b]));
  until(s, () => at(s, tiles[2]).lanes.length === 2 && at(s, tiles[4]).next === 1);
  const copy = roundTrip(s);
  assert.equal(copy.won, false);
  assert.equal(copy.stage, 7);
  assert.equal(copy.launches, 1);
  assert.equal(copy.upgrades.belts, 1);
  ticks(s, 600);
  ticks(copy, 600);
  assert.deepEqual(copy, s);
});

test('free play needs a real ark dispatch and supports repeat launches after reload', () => {
  const s = start();
  s.stage = STAGES.length - 1;
  s.launches = 1;
  s.upgrades.production = 3;
  for (const id of [
    'alloy',
    'pcb',
    'servo',
    'quantum',
    'optics',
    'habitat',
    'thruster',
    'gear',
    'steel',
    'lens',
    'plate',
    'wire',
  ]) {
    s.stock[id] = 1000;
  }
  for (let x = -2; x <= 2; x++) ok(construct(s, [{ type: 'reactor', x, z: -3, dir: 0 }]));
  for (const id of ['computer', 'computer', 'computer', 'computer', 'computer', 'ark', 'ark', 'ark']) {
    ok(construct(s, fit(s, id, 0), id));
  }
  assert.ok(advance(s));
  until(s, () => meetsStage(s), 260);
  const first = roundTrip(s);
  ok(advance(first));
  assert.ok(first.won);
  assert.equal(first.stage, 14);
  assert.equal(first.launches, 2);
  assert.equal(first.stock.ark, s.stock.ark - STAGES[14].need.ark);
  const resumed = roundTrip(first);
  until(resumed, () => meetsStage(resumed), 260);
  ok(advance(resumed));
  assert.equal(resumed.launches, 3);
  assert.equal(resumed.stage, 14);
  assert.ok(roundTrip(resumed).won);
});

test('save imports reject incompatible or unavailable jobs, recipes and parts', () => {
  const s = secondStage();
  ok(construct(s, starterChip, 'chip'));
  const blocks = orient(design('part122', 1), 0, -5, 1);
  ok(construct(s, blocks, 'part122'));
  const raw = serialize(s);
  const machine = (data, type) => Object.values(data.buildings).find((b) => b.type === type);
  for (const damage of [
    (state) => {
      machine(state, 'assembler').job = 'part233';
    },
    (state) => {
      machine(state, 'assembler').recipe = 'gear';
    },
    (state) => {
      state.stage = 2;
      machine(state, 'assembler').job = 'gear';
    },
    (state) => {
      machine(state, 'assembler').input = [];
    },
    (state) => {
      machine(state, 'turner').job = 'plate';
    },
    (state) => {
      machine(state, 'turner').input = { plate: 1 };
    },
    (state) => {
      machine(state, 'painter').input = { part000: 0 };
    },
    (state) => {
      machine(state, 'painter').recipe = 'paint0';
    },
    (state) => {
      machine(state, 'loader').recipe = 'engine';
    },
  ]) {
    const data = JSON.parse(raw);
    damage(data.game);
    assert.throws(() => readSave(JSON.stringify(data)));
  }
});

test('import restores canonical veins and rejects malformed progress, map and cargo', () => {
  const raw = serialize(start());
  const copy = JSON.parse(raw);
  copy.game.ores = { '0,-1': 'copper' };
  assert.deepEqual(readSave(JSON.stringify(copy)).ores, ores);
  assert.throws(() => readSave('invalid JSON'));
  assert.throws(() => readSave('{"format":"other"}'));
  const firstBelt = (s) => Object.values(s.buildings).find((b) => b.lanes?.length);
  for (const damage of [
    (s) => {
      delete s.buildings['0,-1'];
    },
    (s) => {
      delete s.stock.plate;
    },
    (s) => {
      s.stage = STAGES.length;
    },
    (s) => {
      s.upgrades.energy = 9;
    },
    (s) => {
      s.stock.chip = -2;
    },
    (s) => {
      firstBelt(s).x += 1;
    },
    (s) => {
      firstBelt(s).lanes[0].item = 'unknown';
    },
    (s) => {
      firstBelt(s).lanes[0].item = ['plate'];
    },
    (s) => {
      firstBelt(s).lanes[0].t = 1.01;
    },
    (s) => {
      firstBelt(s).lanes[0].dir = -1;
    },
    (s) => {
      firstBelt(s).progress = null;
    },
    (s) => {
      firstBelt(s).type = 'unknown';
    },
  ]) {
    const data = JSON.parse(raw);
    damage(data.game);
    assert.throws(() => readSave(JSON.stringify(data)));
  }
});
