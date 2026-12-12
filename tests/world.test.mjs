import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Scene, Vector3 } from '../vendor/three.module.min.js';
import {
  MAP_LIMIT,
  cells,
  cliffs,
  deposits,
  obstruction,
  ores,
  regionAt,
  regions,
  regionTiles,
} from '../js/world.js';
import { landscape } from '../js/terrain.js';
import { FactoryView } from '../js/view.js';

const key = (x, z) => x + ',' + z;

test('the first five islands and every original extraction site survive map expansion', () => {
  const existing = (k) => (regionTiles[k] ?? 0) < 5;
  const before = JSON.stringify([
    [...cells].filter(existing),
    [...cliffs].filter(existing),
    Object.fromEntries(Object.entries(ores).filter(([k]) => existing(k))),
    deposits.filter((d) => d.region < 5),
  ]);
  assert.equal(
    createHash('sha256').update(before).digest('hex'),
    '837297be42da327e8fe12af1794bf4cc3bbb5f42add72b22040f3d6394433b7f'
  );
});

test('each outer plateau has an uninterrupted construction square and accessible perimeter veins', () => {
  assert.equal(regions.length, 9);
  assert.ok(cells.size >= 11000);
  for (const k of cells) {
    const [x, z] = k.split(',').map(Number);
    assert.ok(Math.max(Math.abs(x), Math.abs(z)) <= MAP_LIMIT);
    assert.equal(regionAt(x, z), regionTiles[k] ?? 0);
  }
  for (const { x, z, id, region } of deposits) {
    assert.equal(ores[key(x, z)], id);
    assert.equal(regionAt(x, z), region);
    assert.equal(obstruction(x, z), null);
  }
  for (let i = 5; i < regions.length; i++) {
    const { x, z, open } = regions[i];
    assert.ok(open >= 30);
    for (let dx = 0; dx < open; dx++)
      for (let dz = 0; dz < open; dz++) {
        const u = x + dx - Math.floor(open / 2),
          v = z + dz - Math.floor(open / 2);
        assert.equal(obstruction(u, v), null);
        assert.equal(ores[key(u, v)], undefined);
        assert.equal(regionAt(u, v), i);
      }
    const reachable = new Set(),
      pending = [[x, z]];
    while (pending.length) {
      const [a, b] = pending.pop(),
        k = key(a, b);
      if (reachable.has(k) || obstruction(a, b)) continue;
      assert.equal(regionTiles[k], i, 'land bridge to another island');
      reachable.add(k);
      pending.push([a - 1, b], [a + 1, b], [a, b - 1], [a, b + 1]);
    }
    const fields = deposits.filter((d) => d.region === i);
    for (const d of fields) assert.ok(reachable.has(key(d.x, d.z)), d.id);
    const kinds = new Set(fields.map((d) => d.id));
    for (const id of ['iron', 'copper', 'quartz', 'water']) assert.ok(kinds.has(id), id);
    assert.ok(kinds.size >= 7);
  }
});

test('minimap navigation remains the inverse of its projection across the full archipelago', () => {
  const w = 360,
    h = 222,
    coords = [];
  const view = Object.create(FactoryView.prototype);
  const ctx = {
    drawImage() {},
    strokeRect() {},
    fillRect(x, y, width, height) {
      coords.push([(x + width / 2) / w, (y + height / 2) / h]);
    },
  };
  Object.assign(view, {
    width: 1140,
    height: 765,
    pivot: new Vector3(),
    target: new Vector3(),
    scale: 82,
    basemap: { width: w, height: h },
    move() {},
  });
  view.minimap({ width: w, height: h, getContext: () => ctx }, { buildings: regions });
  for (const [i, { x, z }] of regions.entries()) {
    const [u, v] = coords[i];
    assert.ok(u > 0 && u < 1 && v > 0 && v < 1);
    view.navigate(u, v);
    assert.ok(view.target.distanceTo(new Vector3(x, 0, z)) < 1e-8);
  }
});

test('leaving the map releases terrain buffers and rebuilding respects occupied deposits', () => {
  const scene = new Scene(),
    ground = landscape(scene),
    cell = '-4,2';
  const geometry = ground.deposits[cell].geometry;
  let disposed = 0;
  for (const node of scene.children)
    if (node.isGroup) node.children[0].geometry.addEventListener('dispose', () => disposed++);
  ground.occupy({ [cell]: { type: 'miner' } });
  assert.equal(ground.deposits[cell].visible, false);
  assert.ok(ground.reveal(MAP_LIMIT, MAP_LIMIT, 12));
  assert.ok(disposed > 0);
  assert.equal(scene.children.length, 2);
  assert.equal(Object.keys(ground.deposits).length, 0);
  ground.reveal(0, 0, 16);
  assert.equal(ground.deposits[cell].geometry, geometry);
  assert.equal(ground.deposits[cell].visible, false);
  ground.occupy({});
  assert.equal(ground.deposits[cell].visible, true);
  assert.equal(ground.reveal(0, 0, 16), false);
});
