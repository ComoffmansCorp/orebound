import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDINGS,
  DIR,
  ITEMS,
  RECIPES,
  STAGES,
  MANUAL,
  PARTS,
  decodePart,
  fulfill,
  order,
  partId,
  advance,
  availableRecipes,
  canPlace,
  cargo,
  craft,
  createGame,
  place,
  power,
  remove,
  research,
  rotate,
  setRecipe,
  status,
  step,
} from '../js/sim.js';
import { TECH, learn } from '../js/research.js';
import { ores, starter, obstruction } from '../js/world.js';

const tile = (type, x, z, dir = 0, recipe) => ({ type, x, z, dir, recipe });
const get = (s, x, z) => s.buildings[x + ',' + z];
const ok = (error) => assert.equal(error, null);
function run(s, seconds, done = () => false) {
  for (let i = 0; i < 30 * seconds && !done(); i++) step(s, 1 / 30);
}
function waitFor(s, targets, timeout = 180) {
  const ready = () => Object.entries(targets).every(([id, n]) => s.stock[id] >= n);
  run(s, timeout, ready);
  assert.ok(ready(), 'Expected ' + JSON.stringify(targets) + ', got ' + JSON.stringify(s.stock));
}

test('starter operates for a minute and keeps moving identically after JSON save/load', () => {
  const s = createGame(ores, starter);
  assert.deepEqual(power(s), { used: 20, total: 35 });
  assert.ok(Object.values(s.buildings).some((b) => cargo(s, b).length));
  assert.ok(advance(s));
  run(s, 12);
  const copy = JSON.parse(JSON.stringify(s));
  run(s, 50);
  run(copy, 50);
  assert.deepEqual(copy, s);
  assert.ok(s.delivered.plate >= 30 && s.delivered.wire >= 30);
  ok(advance(s));
  assert.equal(s.stage, 1);
  assert.ok(s.stock.plate >= 50);
});

test('construction checks, manual recovery, belt turns and exact refunds', () => {
  const s = createGame({ '0,0': 'iron' }, [tile('hub', 3, 0)], 0);
  assert.ok(craft(s, 'plate'));
  assert.ok(canPlace(s, 'miner', 1, 0));
  assert.ok(place(s, 'loader', 1, 0));
  assert.ok(place(s, 'hub', 0, 0));
  assert.ok(remove(s, 3, 0));
  s.stock.plate = s.stock.wire = 0;
  assert.ok(place(s, 'miner', 0, 0));
  assert.ok(craft(s, 'chip'));
  for (const id of MANUAL) {
    for (let i = 0; i < (id === 'plate' ? 8 : 2); i++) ok(craft(s, id));
  }
  ok(place(s, 'miner', 0, 0));
  ok(place(s, 'belt', 1, 0));
  run(s, 5);
  assert.equal(get(s, 1, 0).lanes.length, 1);
  assert.equal(s.stock.plate, 1);
  ok(place(s, 'belt', 1, 0, 3));
  assert.equal(get(s, 1, 0).lanes[0].dir, 3);
  ok(rotate(s, 1, 0));
  assert.equal(get(s, 1, 0).dir, 0);
  ok(remove(s, 1, 0));
  ok(remove(s, 0, 0));
  assert.equal(s.stock.plate, 8);
  assert.equal(s.stock.wire, 2);
  assert.equal(s.stock.iron, s.crafted.iron);
});

test('blocked output stops production and recipe changes conserve work in progress', () => {
  const s = createGame({}, [
    tile('solar', 0, 3),
    tile('assembler', 0, 0),
    tile('loader', -1, 0),
    tile('loader', 0, -1, 1, 'wire'),
  ]);
  s.stage = 2;
  const a = get(s, 0, 0);
  assert.deepEqual(availableRecipes(s, a), ['chip', 'gear']);
  run(s, 2);
  assert.equal(a.job, 'chip');
  ok(setRecipe(s, 0, 0, 'gear'));
  assert.equal(s.stock.plate, 60);
  assert.equal(s.stock.wire, 24);
  assert.ok(setRecipe(s, 0, 0, 'engine'));
  run(s, 40);
  assert.equal(a.output.gear, 1);
  assert.equal(s.stock.plate, 54); // one gear and two buffered batches
  assert.equal(s.stock.wire, 24);
  ok(setRecipe(s, 0, 0, 'chip'));
  assert.equal(s.stock.plate, 58);
  assert.equal(s.stock.gear, 1);
});

test('bridge carries independent crossing lanes without mixing', () => {
  const s = createGame({ '-1,0': 'iron', '0,-1': 'copper' }, [
    tile('solar', 2, 2),
    tile('miner', -1, 0),
    tile('miner', 0, -1, 1),
    tile('bridge', 0, 0),
    tile('belt', 1, 0),
    tile('belt', 0, 1, 1),
  ]);
  run(s, 2.2);
  assert.equal(cargo(s, get(s, 0, 0)).length, 2);
  run(s, 2);
  assert.equal(get(s, 1, 0).lanes[0].item, 'iron');
  assert.equal(get(s, 0, 1).lanes[0].item, 'copper');
});

test('a merge gives both full-speed loaders a turn and spends only dispatched cargo', () => {
  const s = createGame({}, [
    tile('solar', 2, 2),
    tile('loader', -1, 0),
    tile('loader', 0, -1, 1, 'wire'),
    tile('belt', 0, 0),
    tile('depot', 1, 0),
  ]);
  run(s, 45);
  assert.ok(s.delivered.plate > 30 && s.delivered.wire > 30);
  assert.ok(Math.abs(s.delivered.plate - s.delivered.wire) <= 1);
  ok(remove(s, 0, 0));
  assert.equal(s.stock.plate, 61);
  assert.equal(s.stock.wire, 24);
});

test('blocked routes report a missing connection, a wrong recipe or opposing belt', () => {
  const s = createGame({}, [tile('solar', -2, 1), tile('loader', -1, 0)]);
  s.stage = 1;
  const loader = get(s, -1, 0);
  run(s, 1);
  assert.equal(status(s, loader), 'Подключите выход');
  ok(place(s, 'smelter', 0, 0));
  ok(setRecipe(s, 0, 0, 'wire'));
  assert.equal(status(s, loader), 'Не подходит рецепт');
  ok(remove(s, 0, 0));
  ok(place(s, 'belt', 0, 0, 2));
  assert.equal(status(s, loader), 'Встречное движение');
});

test('splitter alternates three ways and skips dead ends', () => {
  const s = createGame({ '-1,0': 'copper' }, [
    tile('miner', -1, 0),
    tile('splitter', 0, 0),
    tile('depot', 1, 0),
    tile('depot', 0, 1),
    tile('depot', 0, -1),
    tile('solar', 2, 2),
  ]);
  run(s, 2);
  const seen = [];
  for (let i = 0; i < 7; i++) {
    run(s, 0.4);
    seen.push(get(s, 0, 0).lanes[0].dir);
    run(s, 1.6);
  }
  assert.deepEqual(seen, [0, 1, 3, 0, 1, 3, 0]);
  ok(remove(s, 0, 1));
  ok(remove(s, 1, 0));
  run(s, 8);
  assert.equal(s.delivered.copper, 11);
});

test('power shortage scales machine work, research is paid once per level', () => {
  const s = createGame({}, [tile('hub', 0, 0), tile('lab', 1, 1)], 0);
  s.stage = 3;
  const initial = s.science;
  run(s, 24);
  assert.ok(Math.abs(s.science - initial - 5) < 1e-8);
  ok(place(s, 'solar', 2, 2));
  run(s, 21);
  ok(research(s, 'energy'));
  assert.equal(power(s).total, 24);
  assert.ok(Math.abs(s.science - initial - 7.25) < 1e-8);
  const paid = s.science;
  assert.ok(learn(s, 'film'));
  assert.ok(research(s, 'energy')); // needs recovery first
  assert.equal(s.science, paid);
});

test('orders teach stamping, turning and painting before covering all 48 parts', () => {
  const s = createGame(ores, starter);
  assert.ok(fulfill(s));
  assert.ok(place(s, 'cutter', 0, -2));
  assert.equal(decodePart('plate'), null);
  assert.equal(decodePart('part444'), null);
  waitFor(s, STAGES[0].need);
  ok(advance(s));
  const seen = new Set();
  for (let i = 0; i < 51; i++) {
    const { item, count, reward, science } = order(s);
    if (i < 3) assert.equal(item, ['part000', 'part110', 'part201'][i]);
    else seen.add(item);
    assert.ok(fulfill(s));
    const { shape, dir, color } = decodePart(item);
    const line = [
      ['loader', 'plate'],
      ['cutter', partId(shape)],
    ];
    for (let j = 0; j < dir; j++) line.push(['turner']);
    if (color) line.push(['painter', 'paint' + color]);
    // All parts travel down the same line, whatever the requested orientation.
    // Each layout is built against the free side of the starting base.
    line.forEach(([type, recipe], pos) => {
      const z = pos - line.length - 1;
      ok(obstruction(0, z));
      ok(place(s, type, 0, z, 1));
      if (recipe) ok(setRecipe(s, 0, z, recipe));
    });
    waitFor(s, { [item]: count });
    const before = { ...s.stock },
      points = s.science;
    ok(fulfill(s));
    assert.equal(s.orders, i + 1);
    assert.equal(s.stage, 1);
    assert.equal(s.stock[item], before[item] - count);
    assert.equal(s.science, points + science);
    for (const [id, n] of Object.entries(reward)) assert.equal(s.stock[id], before[id] + n);
    for (let j = 0; j < line.length; j++) ok(remove(s, 0, -2 - j));
  }
  assert.deepEqual(seen, new Set(Object.keys(PARTS)));
  assert.equal(order(s).item, order({ orders: 3 }).item);
});

test('repainting returns the original part if cancelled and loaders list owned parts only', () => {
  const s = createGame({}, [
    tile('solar', 0, 1),
    tile('loader', -1, 0),
    tile('painter', 0, 0),
    tile('turner', 1, 0),
    tile('depot', 2, 0),
  ]);
  s.stage = 1;
  const loader = get(s, -1, 0);
  assert.deepEqual(
    availableRecipes(s, loader).filter((id) => PARTS[id]),
    []
  );
  s.stock.part231 = 1;
  assert.deepEqual(
    availableRecipes(s, loader).filter((id) => PARTS[id]),
    ['part231']
  );
  ok(setRecipe(s, -1, 0, 'part231'));
  ok(setRecipe(s, 0, 0, 'paint3'));
  run(s, 1);
  assert.equal(s.stock.part231, 0);
  assert.equal(get(s, 0, 0).job, 'part231');
  assert.deepEqual(
    availableRecipes(s, loader).filter((id) => PARTS[id]),
    ['part231']
  );
  ok(setRecipe(s, 0, 0, 'paint2'));
  assert.equal(s.stock.part231, 1);
  run(s, 4);
  assert.equal(s.stock.part202, 1); // 270° + 90° = 0° with the new color
  assert.equal(s.stock.part231, 0);
  assert.equal(s.stock.part203, 0);
});

test('all seven original contracts, two rockets and all 28 early technologies without injected resources', () => {
  const s = createGame(ores, starter);
  function build(type, x, z, dir = 0, id) {
    ok(obstruction(x, z));
    ok(place(s, type, x, z, dir));
    if (id) ok(setRecipe(s, x, z, id));
  }
  function claim() {
    waitFor(s, STAGES[s.stage].need);
    ok(advance(s));
  }
  claim();
  build('assembler', -1, -1);
  build('loader', -2, -1, 0, 'plate');
  build('loader', -1, 0, 3, 'wire');
  waitFor(s, { chip: 12 });
  ok(remove(s, -1, -1));
  ok(remove(s, -2, -1));
  ok(remove(s, -1, 0));
  claim();
  build('solar', 2, 2);
  build('solar', 3, 2);
  build('miner', -1, 5);
  build('smelter', 0, 5);
  build('depot', 1, 5);

  // Reuse a single four-way cell. Pairs of input loaders sit directly next
  // to the machine. The third input becomes necessary for engines and rockets.
  function produce(id, count) {
    if (s.stock[id] >= count) return;
    const r = RECIPES[id];
    const parts = Object.keys(r.input);
    const cost = { ...BUILDINGS[r.building].cost };
    for (const [part, n] of Object.entries(r.input)) {
      cost[part] = (cost[part] || 0) + n * (count - s.stock[id]);
    }
    cost.plate = (cost.plate || 0) + 4 + 3 * parts.length;
    cost.wire = (cost.wire || 0) + 2 + parts.length;
    // Components like engines consume other parts (steel, gears) that are
    // needed again for the launchpad. Refill those after the engines.
    const subparts = Object.keys(cost).filter((part) => !MANUAL.includes(part));
    subparts.sort((a, b) => RECIPES[b].stage - RECIPES[a].stage);
    for (const part of subparts) produce(part, cost[part]);
    waitFor(s, cost);
    const [x, z] = [1, -3];
    build(r.building, x, z, 0, id);
    build('depot', x + 1, z);
    parts.forEach((part, i) => {
      const dir = [0, 1, 3][i];
      const [dx, dz] = DIR[dir];
      build('loader', x - dx, z - dz, dir, part);
    });
    waitFor(s, { [id]: count });
    for (const [dx, dz] of DIR) if (get(s, x + dx, z + dz)) ok(remove(s, x + dx, z + dz));
    ok(remove(s, x, z));
  }

  produce('gear', 10);
  claim();
  build('lab', 2, 3);
  produce('lens', 10);
  produce('steel', 12);
  claim();
  for (const id of ['carbide', 'rollers', 'airflow', 'bins', 'servos']) ok(learn(s, id));
  build('reactor', 1, 3);
  produce('battery', 12);
  produce('core', 6);
  claim();
  produce('engine', 6);
  produce('steel', 6);
  claim();
  produce('rocket', 1);
  claim();
  assert.equal(s.won, false);
  assert.equal(s.stage, 7);
  assert.equal(s.launches, 1);
  assert.ok(s.t < 900);
  produce('rocket', 1);
  assert.ok(s.stock.rocket >= 1);
  assert.ok(advance(s));
  assert.equal(s.launches, 1);

  // Earn every remaining first-chapter node using the same
  // factory and the original laboratory; no stock or science is injected.
  const tree = Object.keys(TECH)
    .filter((id) => TECH[id].stage <= 6)
    .sort((a, b) => TECH[a].stage - TECH[b].stage);
  for (const id of tree) {
    if (s.tech[id]) continue;
    const node = TECH[id];
    const parts = Object.keys(node.cost).filter((part) => !MANUAL.includes(part));
    parts.sort((a, b) => RECIPES[b].stage - RECIPES[a].stage);
    for (const part of parts) produce(part, node.cost[part]);
    waitFor(s, node.cost);
    run(s, 150, () => s.science >= node.price);
    ok(learn(s, id));
  }
  assert.equal(Object.keys(s.tech).length, 28);
  assert.ok(s.t < 1200);
  for (const id of Object.keys(ITEMS)) assert.ok(Number.isInteger(s.stock[id]) && s.stock[id] >= 0);
});
