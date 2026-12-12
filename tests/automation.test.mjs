import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DIR,
  active,
  availableRecipes,
  createGame,
  enabled,
  place,
  power,
  remove,
  rotate,
  setRecipe,
  setRule,
  status,
  step,
  togglePause,
  tunnelEntry,
  tunnelPeer,
  validRule,
} from '../js/sim.js';
import { construct, readSave, serialize } from '../js/plans.js';
import { ores, starter } from '../js/world.js';

const tile = (type, x, z, dir = 0, recipe) => ({ type, x, z, dir, recipe });
const get = (s, x, z = 0) => s.buildings[x + ',' + z];
const ok = (result) => assert.equal(result, null);
function factory(...tiles) {
  const s = createGame({}, [tile('solar', 9, 9), ...tiles], 0);
  s.stage = 3;
  return s;
}
function run(s, seconds, stop = () => false) {
  for (let i = 0; i < seconds * 30 && !stop(); i++) step(s, 1 / 30);
}

test('pause holds cargo and partially assembled items without drawing power', () => {
  const s = factory(
    tile('loader', -1, 0, 0, 'iron'),
    tile('belt', 0, 0),
    tile('smelter', 1, 0),
    tile('depot', 2, 0)
  );
  s.stock.iron = 5;
  const belt = get(s, 0),
    furnace = get(s, 1);
  run(s, 2);
  assert.ok(belt.lanes[0].t > 0 && furnace.progress > 0);
  assert.equal(furnace.job, 'plate');
  ok(togglePause(s, 0, 0));
  ok(togglePause(s, 1, 0));
  assert.equal(power(s).used, 1);
  assert.equal(status(s, belt), 'На паузе');
  assert.equal(active(s, furnace), false);
  const frozen = JSON.stringify([belt, furnace]);
  run(s, 10);
  assert.equal(JSON.stringify([belt, furnace]), frozen);
  assert.equal(s.stock.iron, 3);
  ok(togglePause(s, 0, 0));
  run(s, 4);
  assert.equal(belt.lanes[0].t, 1);
  assert.equal(s.stock.iron, 3);
  ok(togglePause(s, 1, 0));
  run(s, 15);
  assert.equal(s.delivered.plate, 5);
  assert.equal(s.stock.iron, 0);
});

test('manual stop takes priority over a rule and generators count only when enabled', () => {
  const s = factory(tile('hub', 0, 0), tile('lab', 1, 0));
  const initialScience = s.science;
  assert.ok(togglePause(s, 0, 0));
  assert.ok(setRule(s, 0, 0, null));
  assert.ok(togglePause(s, 1, 1));
  assert.ok(setRule(s, 1, 1, null));
  const solar = get(s, 9, 9);
  const rule = { item: 'plate', mode: 'below', count: 60 };
  ok(setRule(s, 9, 9, rule));
  rule.count = 999;
  assert.equal(enabled(s, solar), false);
  assert.equal(status(s, solar), 'Ожидает условия');
  assert.deepEqual(power(s), { used: 6, total: 5 });
  ok(togglePause(s, 9, 9));
  ok(place(s, 'belt', 2, 2, 0));
  assert.equal(enabled(s, solar), false);
  ok(togglePause(s, 9, 9));
  assert.deepEqual(power(s), { used: 6, total: 20 });
  ok(togglePause(s, 1, 0));
  run(s, 20);
  assert.equal(s.science, initialScience);
  assert.equal(power(s).used, 0);
  ok(togglePause(s, 1, 0));
  run(s, 4);
  assert.ok(Math.abs(s.science - initialScience - 1) < 1e-8);
});

test('simultaneous loaders preserve the same exact inventory reserve', () => {
  const s = factory(tile('loader', 0, 0), tile('loader', 0, 1), tile('belt', 1, 0), tile('belt', 1, 1));
  for (const z of [0, 1]) ok(setRule(s, 0, z, { item: 'plate', mode: 'above', count: 59 }));
  run(s, 5);
  assert.equal(s.stock.plate, 59);
  assert.equal(get(s, 1).lanes.length + get(s, 1, 1).lanes.length, 1);
  assert.equal(power(s).used, 0);
  const stopped = get(s, 1).lanes.length ? 1 : 0;
  ok(setRule(s, 0, stopped, null));
  run(s, 2);
  assert.equal(s.stock.plate, 58);
  assert.equal(get(s, 1).lanes.length + get(s, 1, 1).lanes.length, 2);
});

test('receiving threshold stops further transfers and resumes from a blocked buffer', () => {
  const s = factory(tile('loader', -1, 0, 0, 'iron'), tile('smelter', 0, 0), tile('depot', 1, 0));
  s.stock.iron = 4;
  ok(setRule(s, 1, 0, { item: 'plate', mode: 'below', count: 62 }));
  run(s, 12);
  assert.equal(s.stock.plate, 62);
  assert.equal(get(s, 0).output.plate, 1);
  assert.equal(enabled(s, get(s, 1)), false);
  ok(place(s, 'belt', 2, 2, 0));
  run(s, 3);
  assert.equal(s.stock.plate, 62);
  assert.equal(s.delivered.plate, 3);
  ok(setRule(s, 1, 0, null));
  run(s, 1);
  assert.equal(s.delivered.plate, 4);
});

test('invalid conditions leave a previously configured rule intact', () => {
  const s = factory(tile('solar', 0, 0));
  const good = { item: 'part233', mode: 'below', count: 999999 };
  ok(setRule(s, 0, 0, good));
  for (const bad of [
    false,
    undefined,
    [],
    {},
    { ...good, count: 1000000 },
    { ...good, count: -1 },
    { ...good, count: 1.5 },
    { ...good, mode: 'less' },
    { ...good, item: 'bad' },
    { ...good, item: ['iron'] },
  ]) {
    assert.equal(validRule(bad), false);
    assert.ok(setRule(s, 0, 0, bad));
    assert.deepEqual(get(s, 0).rule, good);
  }
  assert.equal(validRule(null), true);
});

test('sorter admits from behind, locks filtered cargo to front and alternates other cargo', () => {
  const s = factory(
    tile('loader', -1, 0, 0, 'wire'),
    tile('sorter', 0, 0),
    tile('belt', 1, 0),
    tile('belt', 0, 1, 1),
    tile('belt', 0, -1, 3)
  );
  s.stock.wire = 2;
  run(s, 4);
  assert.equal(get(s, 0, 1).lanes[0].item, 'wire');
  assert.equal(get(s, 0, -1).lanes[0].item, 'wire');
  assert.equal(get(s, 1).lanes.length, 0);
  ok(setRecipe(s, -1, 0, 'plate'));
  ok(remove(s, 0, 1));
  ok(remove(s, 0, -1));
  ok(place(s, 'depot', 0, 1));
  run(s, 6);
  assert.equal(get(s, 1).lanes[0].item, 'plate');
  assert.equal(get(s, 0).lanes[0].item, 'plate');
  assert.equal(s.delivered.plate, 0);
  const lateral = factory(tile('loader', 0, 1, 3), tile('sorter', 0, 0), tile('depot', 1, 0));
  run(lateral, 4);
  assert.equal(lateral.delivered.plate, 0);
  assert.equal(status(lateral, get(lateral, 0, 1)), 'Вход только сзади');
});

test('reprogramming a loaded sorter never duplicates its cargo', () => {
  const s = factory(tile('loader', -1, 0), tile('sorter', 0, 0), tile('depot', 0, -1));
  const b = get(s, 0);
  assert.ok(!availableRecipes(s, b).includes('part132'));
  s.stock.part132 = 1;
  ok(setRecipe(s, -1, 0, 'part132'));
  ok(setRecipe(s, 0, 0, 'part132'));
  run(s, 5);
  assert.equal(b.lanes[0].item, 'part132');
  assert.equal(s.stock.part132, 0);
  assert.ok(availableRecipes(s, b).includes('part132'));
  ok(setRecipe(s, 0, 0, 'plate'));
  assert.equal(s.stock.part132, 0);
  run(s, 4);
  assert.ok(s.delivered.part132 > 0);
  ok(togglePause(s, -1, 0));
  run(s, 3);
  assert.equal(s.stock.part132, 1);
});

test('tunnels skip one to six intervening cells in all four directions', () => {
  for (let dir = 0; dir < 4; dir++)
    for (const distance of [1, 2, 7, 8]) {
      const [dx, dz] = DIR[dir];
      const along = (type, n) => tile(type, n * dx, n * dz, dir);
      const tiles = [
        along('loader', -1),
        along('tunnel', 0),
        along('tunnel', distance),
        along('depot', distance + 1),
      ];
      for (let i = 1; i < distance; i++) tiles.push(along('solar', i));
      const s = factory(...tiles);
      const from = get(s, 0),
        to = get(s, distance * dx, distance * dz);
      const paired = distance >= 2 && distance <= 7;
      assert.equal(tunnelPeer(s, from), paired ? to : null);
      assert.equal(tunnelPeer(s, to), paired ? from : null);
      assert.equal(tunnelEntry(s, from), paired);
      assert.equal(tunnelEntry(s, to), false);
      run(s, 7);
      assert.equal(s.delivered.plate > 0, paired);
      if (!paired) assert.equal(s.stock.plate, 60);
    }
});

test('pairs are independent of placement order and a preview cannot change live links', () => {
  const s = factory(
    tile('tunnel', 7, 0),
    tile('tunnel', 4, 0),
    tile('tunnel', 0, 0),
    tile('tunnel', 3, 0),
    tile('tunnel', 5, 0, 2)
  );
  assert.equal(tunnelPeer(s, get(s, 0)), get(s, 3));
  assert.equal(tunnelPeer(s, get(s, 4)), get(s, 7));
  assert.equal(tunnelPeer(s, get(s, 5)), null);
  const preview = tile('tunnel', 2, 0);
  assert.equal(tunnelPeer(s, preview), get(s, 0));
  assert.equal(tunnelPeer(s, get(s, 0)), get(s, 3));
  ok(rotate(s, 3, 0));
  assert.equal(tunnelPeer(s, get(s, 0)), get(s, 4));
  assert.equal(tunnelPeer(s, get(s, 7)), null);
  ok(remove(s, 4, 0));
  assert.equal(tunnelPeer(s, get(s, 0)), get(s, 7));
});

test('disabled and detached exits retain the in-flight load until relinked', () => {
  const s = factory(
    tile('loader', -1, 0),
    tile('tunnel', 0, 0),
    tile('tunnel', 5, 0),
    tile('depot', 6, 0),
    tile('loader', 4, 0, 0, 'wire')
  );
  ok(togglePause(s, 5, 0));
  run(s, 4);
  assert.equal(get(s, 0).lanes[0].item, 'plate');
  assert.equal(s.stock.plate, 59);
  ok(togglePause(s, -1, 0));
  ok(remove(s, 5, 0));
  assert.equal(tunnelPeer(s, get(s, 0)), null);
  run(s, 4);
  assert.equal(s.delivered.plate, 0);
  assert.equal(status(s, get(s, 0)), 'Нет пары');
  ok(place(s, 'tunnel', 5, 0));
  run(s, 5);
  assert.equal(s.delivered.plate, 1);
  assert.equal(s.delivered.wire, 0);
  assert.equal(s.stock.plate, 60);
});

test('a saved custom line preserves rules, paused portals and a filter with no stock left', () => {
  const s = createGame(ores, starter);
  s.stage = 3;
  s.stock.chip = 2;
  s.stock.part231 = 2;
  const blocks = [
    { ...tile('loader', 0, -8, 1, 'part231'), rule: { item: 'wire', mode: 'above', count: 0 } },
    tile('sorter', 0, -7, 1, 'part231'),
    tile('tunnel', 0, -6, 1),
    { ...tile('tunnel', 0, -2, 1), paused: true },
  ];
  ok(construct(s, blocks, 'custom'));
  run(s, 5);
  assert.equal(s.stock.part231, 0);
  assert.equal(get(s, 0, -7).lanes[0].item, 'part231');
  assert.equal(get(s, 0, -6).lanes[0].item, 'part231');
  const raw = serialize(s);
  const loaded = readSave(raw);
  assert.deepEqual(loaded, s);
  for (const game of [s, loaded]) {
    ok(togglePause(game, 0, -8));
    ok(togglePause(game, 0, -2));
    run(game, 5);
    assert.equal(game.delivered.part231, 2);
  }
  assert.deepEqual(loaded, s);
  for (const damage of [
    (game) => {
      get(game, 0, -1).paused = true;
    },
    (game) => {
      get(game, 0, -1).rule = blocks[0].rule;
    },
    (game) => {
      get(game, 0, -2).paused = 'yes';
    },
    (game) => {
      get(game, 0, -8).rule.count = -1;
    },
    (game) => {
      get(game, 0, -7).recipe = null;
    },
    (game) => {
      get(game, 0, -6).lanes.push(get(game, 0, -6).lanes[0]);
    },
  ]) {
    const data = JSON.parse(raw);
    damage(data.game);
    assert.throws(() => readSave(JSON.stringify(data)));
  }
});

test('legacy saves without pause or inventory controls remain operational', () => {
  const data = JSON.parse(serialize(createGame(ores, starter)));
  for (const b of Object.values(data.game.buildings)) {
    delete b.rule;
    delete b.paused;
  }
  const restored = readSave(JSON.stringify(data));
  run(restored, 20);
  assert.ok(restored.delivered.plate >= 9);
  assert.ok(restored.delivered.wire >= 9);
});
