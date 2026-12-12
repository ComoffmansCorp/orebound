// Long integration check. Run with node tests/playthrough.mjs from the repository root.
// Begin with the playable save in slot three and use ordinary player operations only.
// Every milestone reloads the factory in memory before dispatching the shipment.
import assert from 'node:assert/strict';
import { demo } from '../js/demo.js';
import {
  step,
  power,
  advance,
  flowCount,
  meetsStage,
  DIR,
  STAGES,
  RECIPES,
  isLocal,
  isFluid,
  setRule,
  status,
} from '../js/sim.js';
import { readSave, serialize, design, orient, costOf, construct, key } from '../js/plans.js';
import { ores, obstruction, cells } from '../js/world.js';
import { learn, TECH } from '../js/research.js';

let s = readSave(demo);
const start = s.t;
const ok = (error, details = '') => {
  if (error) throw Error(error + ' ' + details);
};
function stock() {
  return Object.fromEntries(Object.entries(s.stock).filter(([id]) => !id.startsWith('part') && !isLocal(id)));
}
function flows() {
  return Object.fromEntries(Object.keys(STAGES[s.stage].flow || {}).map((id) => [id, flowCount(s, id)]));
}
function report() {
  console.log(
    'stage',
    s.stage + 1,
    Math.round(s.t - start),
    's',
    Object.keys(s.buildings).length,
    power(s),
    flows()
  );
  if (process.env.VERBOSE) console.log(stock());
}
function until(done, why, seconds = 700) {
  for (let i = 0; i < 30 * seconds && !done(); i++) step(s, 1 / 30);
  if (!done()) {
    report();
    console.log(stock());
    for (const id of Object.keys(s.stock)) {
      const failed = Object.values(s.buildings).filter(
        (b) => b.recipe === id && b.type !== 'loader' && b.type !== 'sorter'
      );
      if (failed.length && !s.stock[id])
        console.log(
          id,
          failed.map((b) => [key(b), status(s, b), b.input])
        );
    }
    throw Error('Timeout ' + why);
  }
}
function wait(cost) {
  until(() => Object.entries(cost).every(([id, n]) => s.stock[id] >= n), JSON.stringify(cost));
}
function claim() {
  until(() => meetsStage(s), 'campaign target');
  report();
  const stage = s.stage;
  for (const [id, n] of Object.entries(STAGES[stage].need)) assert.ok(s.stock[id] >= n);
  for (const [id, n] of Object.entries(STAGES[stage].flow || {})) assert.ok(flowCount(s, id) >= n);
  const restored = readSave(serialize(s));
  assert.deepEqual(restored, s);
  s = restored;
  ok(advance(s));
  assert.equal(s.stage, Math.min(stage + 1, STAGES.length - 1));
  assert.equal(s.won, stage === STAGES.length - 1);
}
function study(...ids) {
  for (const id of ids) {
    if (s.tech[id]) continue;
    const t = TECH[id];
    study(...t.need);
    wait(t.cost);
    until(() => s.science >= t.price, 'science ' + id);
    ok(learn(s, id), id);
  }
}
function cap(item, count) {
  return { item, mode: 'below', count };
}
const empty = (t) => !obstruction(t.x, t.z) && !s.buildings[key(t)];
const coords = [...cells].map((k) => k.split(',').map(Number));
const oreCoords = Object.keys(ores).map((k) => k.split(',').map(Number));
const nearest = (x, z) =>
  coords.slice().sort(([a, b], [c, d]) => (a - x) ** 2 + (b - z) ** 2 - (c - x) ** 2 - (d - z) ** 2);
const add = (type, x, z, dir = 0, recipe) => ({ type, x, z, dir, recipe });
function build(tiles, id, limit) {
  if (limit) for (const b of tiles) if (b.recipe === id && b.type !== 'loader') b.rule = cap(id, limit);
  wait(costOf(tiles));
  ok(construct(s, tiles, 'custom'), JSON.stringify(tiles));
}
function misc(type, count, x, z) {
  const area = nearest(x, z);
  for (let i = 0; i < count; i++) {
    const [a, b] = area.find(([a, b]) => empty({ x: a, z: b }) && !ores[a + ',' + b]);
    build([add(type, a, b)]);
  }
}
function line(id, n, limit, x, z) {
  const order = nearest(x, z);
  const template = design(id, s.stage);
  for (let i = 0; i < n; i++) {
    let done = false;
    for (const [a, b] of order) {
      const tiles = orient(template, a, b, 0);
      if (!tiles.every((t) => empty(t) && !ores[key(t)])) continue;
      build(tiles, id, limit);
      done = true;
      break;
    }
    if (!done) throw Error('space for ' + id);
  }
}
function extract(id, n, limit) {
  const r = RECIPES[id];
  const local = Object.keys(r.input).filter((k) => isLocal(k) || ['iron', 'copper', 'quartz'].includes(k));
  assert.equal(local.length, 1);
  const [raw] = local,
    other = Object.keys(r.input).find((k) => k !== raw);
  for (let i = 0; i < n; i++) {
    let built = false;
    for (const [x, z] of oreCoords) {
      if (ores[x + ',' + z] !== raw) continue;
      for (let d = 0; d < 4; d++) {
        const [dx, dz] = DIR[d];
        const tiles = [
          add(isFluid(raw) ? 'pump' : 'miner', x, z, d),
          add(r.building, x + dx, z + dz, d, id),
          add('depot', x + 2 * dx, z + 2 * dz),
        ];
        if (other) tiles.push(add('loader', x + dx - dz, z + dz + dx, (d + 3) % 4, other));
        if (!tiles.every(empty)) continue;
        build(tiles, id, limit);
        built = true;
        break;
      }
      if (built) break;
    }
    if (!built) throw Error('no deposit for ' + id);
  }
}
// A pump, any number of pipes with turns, the processing plant, and its outlet.
// The second input is fed using a drill or another pump.
function wet(id, pumpX, pumpZ, pipeZ, plantX, outDir, feedX = plantX - 1, feedZ = pipeZ) {
  const p = RECIPES[id];
  const solid = Object.keys(p.input).find((k) => k !== 'water');
  assert.equal(ores[feedX + ',' + feedZ], solid);
  assert.equal(ores[pumpX + ',' + pumpZ], 'water');
  const route = (x, z, X, Z, first, channel) => {
    const tiles = [];
    while (x !== X || z !== Z) {
      const dir = z !== Z ? (z > Z ? 3 : 1) : x > X ? 2 : 0;
      tiles.push(add(tiles.length ? channel : first, x, z, dir));
      x += DIR[dir][0];
      z += DIR[dir][1];
    }
    return tiles;
  };
  build(
    [
      ...route(pumpX, pumpZ, plantX, pipeZ, 'pump', 'pipe'),
      ...route(
        feedX,
        feedZ,
        plantX,
        pipeZ,
        isFluid(solid) ? 'pump' : 'miner',
        isFluid(solid) ? 'pipe' : 'belt'
      ),
      add(p.building, plantX, pipeZ, outDir, id),
      add('depot', plantX, pipeZ + DIR[outDir][1]),
    ],
    id,
    1500
  );
}
claim();
assert.equal(s.stage, 7);
assert.equal(s.won, false);
assert.equal(s.launches, 1);
// Supply the distant construction crews using the original island.
extract('plate', 6, 2500);
extract('glass', 4, 1700);
extract('wire', 3, 2100);
line('gear', 2, 380, -8, 8);
line('chip', 3, 480, -4, 9);
line('steel', 3, 420, 1, 11);
study('nano', 'grid', 'kilns', 'aquifer', 'drive');
misc('reactor', 3, 5, -9);
misc('lab', 6, 5, -8);
line('lens', 2, 300, 6, 9);
line('core', 2, 250, 10, 9);
line('engine', 1, 220, 10, 10);
line('battery', 2, 250, 13, 9);
for (const z of [-30, -29, -28])
  build(
    [add('miner', -34, z), add('belt', -33, z), add('kiln', -32, z, 0, 'coke'), add('depot', -31, z)],
    'coke',
    1700
  );
wet('alumina', -21, -32, -34, -25, 3);
wet('alumina', -23, -32, -33, -25, 1);
wet('alumina', -24, -31, -31, -25, 1, -26, -32);
line('aluminum', 4, 1100, -27, -29);
// Keep enough alumina for research even while every foundry is demanding it.
for (const b of Object.values(s.buildings))
  if (b.type === 'loader' && b.recipe === 'alumina')
    ok(setRule(s, b.x, b.z, { item: 'alumina', mode: 'above', count: 15 }));
claim();
study('fraction', 'pressure', 'mirrors');
wet('acid', -31, -25, -26, -32, 3);
wet('acid', -32, -24, -25, -33, 1);
wet('acid', -32, -23, -23, -33, 1, -34, -24);
wet('plastic', 23, -32, -31, 21, 3);
wet('plastic', 24, -32, -30, 21, 1);
wet('plastic', 25, -32, -28, 21, 1, 20, -29);
wet('plastic', 27, -22, -22, 24, 3, 23, -22);
wet('plastic', 28, -22, -21, 24, 1, 23, -21);
wet('plastic', 29, -22, -19, 24, 1, 23, -20);
wet('acid', 25, -33, -33, 27, 3, 29, -33);
extract('coke', 7, 1700);
extract('rubber', 2, 760);
extract('fuel', 2, 660);
claim();
study('ions', 'rail', 'loop');
extract('electrolyte', 3, 860);
line('cell', 4, 520, 26, -26);
line('pcb', 4, 660, 23, -23);
claim();
study('induction', 'drills', 'inductor');
extract('sponge', 4, 940);
line('alloy', 4, 940, 23, 23);
line('servo', 3, 470, 21, 26);
claim();
study('silicon', 'arm', 'fusion');
// Build reserves before downstream lines consume the measured intermediates.
extract('ingot', 4, 780);
wait({ ingot: 280, pcb: 220 });
line('wafer', 4, 510, -26, 20);
wait({ wafer: 155 });
line('optics', 4, 420, -26, 23);
claim();
study('vacuum', 'boosters');
wait({ alloy: 390, plastic: 760, optics: 155 });
line('composite', 4, 460, 31, 26);
wait({ composite: 210 });
line('frame', 3, 230, 31, 29);
line('quantum', 4, 260, -26, 29);
claim();
study('drydock', 'mine', 'reactors');
wait({ frame: 95, engine: 100, servo: 140, cell: 170 });
line('thruster', 4, 240, -21, 27);
line('habitat', 4, 230, -21, 30);
claim();
// The older composite and servo factories otherwise use all available alloy.
for (const b of Object.values(s.buildings))
  if (b.type === 'loader' && b.recipe === 'alloy')
    ok(setRule(s, b.x, b.z, { item: 'alloy', mode: 'above', count: 55 }));
study('assembly', 'network', 'storage');
study(...Object.keys(TECH));
wait({ quantum: 210, pcb: 200, optics: 110, thruster: 82, habitat: 55 });
line('computer', 4, 155, -14, 0);
wait({ computer: 52 });
line('ark', 3, 75, 4, 0);
claim();
assert.ok(s.won && s.launches === 2 && s.stage === 14);
assert.equal(Object.keys(s.tech).length, Object.keys(TECH).length);
assert.deepEqual(readSave(serialize(s)), s);
console.log('Complete', Math.round(s.t - start), 's', Object.keys(s.tech).length, 'techs');
